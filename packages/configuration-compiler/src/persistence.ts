import { CONFIGURATION_SCHEMA_VERSION, createEmptyConfiguration, migrateGovernedFoundations, migrateStoryPalette, migrateStudioGradientShades, type StudioConfiguration } from "@uxms/validation-engine";
import { pruneFoundations } from "@uxms/token-registry";
import { canonicalJson, configurationHash } from "./hash.js";

/** Minimal synchronous key/value interface (satisfied by window.localStorage). */
export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export class MemoryStorage implements KeyValueStorage {
  #data = new Map<string, string>();
  getItem(key: string) {
    return this.#data.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.#data.set(key, value);
  }
  removeItem(key: string) {
    this.#data.delete(key);
  }
}

export interface SavedVersion {
  revision: number;
  savedAt: string;
  hash: string;
  configuration: StudioConfiguration;
}

interface StoredDocument {
  format: "uxms.configurations";
  formatVersion: 1;
  /** configuration id → versions, newest last */
  configurations: Record<string, SavedVersion[]>;
  activeId?: string;
}

type Migration = (input: Record<string, unknown>) => Record<string, unknown>;

/** Schema migrations keyed by the version they upgrade *from*. Version 1 is the first schema. */
export const MIGRATIONS: Record<number, Migration> = {};

export function migrateConfiguration(input: unknown): StudioConfiguration {
  if (!input || typeof input !== "object") throw new Error("Configuration must be an object");
  let doc = input as Record<string, unknown>;
  let version = typeof doc["schemaVersion"] === "number" ? doc["schemaVersion"] : 0;
  while (version < CONFIGURATION_SCHEMA_VERSION) {
    const migrate = MIGRATIONS[version];
    if (!migrate) throw new Error(`No migration from configuration schema ${version}`);
    doc = migrate(doc);
    version = doc["schemaVersion"] as number;
  }
  if (version > CONFIGURATION_SCHEMA_VERSION) throw new Error(`Configuration schema ${version} is newer than supported (${CONFIGURATION_SCHEMA_VERSION})`);
  const base = createEmptyConfiguration();
  const properties = (doc["properties"] ?? {}) as Partial<StudioConfiguration["properties"]>;
  // Foundations are optional: empty containers are dropped; values are kept for validation to report.
  const foundations = pruneFoundations(doc["foundations"]);
  const migrated: StudioConfiguration = {
    ...base,
    ...(doc as Partial<StudioConfiguration>),
    schemaVersion: CONFIGURATION_SCHEMA_VERSION,
    tokens: { ...((doc["tokens"] as StudioConfiguration["tokens"]) ?? {}) },
    properties: {
      global: { ...(properties.global ?? {}) },
      components: { ...(properties.components ?? {}) },
      breakpoints: Object.fromEntries(
        Object.entries(properties.breakpoints ?? {}).map(([breakpoint, overrides]) => [
          breakpoint,
          {
            ...(overrides.global ? { global: { ...overrides.global } } : {}),
            ...(overrides.components
              ? { components: Object.fromEntries(Object.entries(overrides.components).map(([id, values]) => [id, { ...values }])) }
              : {}),
          },
        ]),
      ),
    },
    recipes: { ...((doc["recipes"] as StudioConfiguration["recipes"]) ?? {}) },
    ...(doc["composition"] ? { composition: doc["composition"] as StudioConfiguration["composition"] } : {}),
  };
  if (foundations !== undefined) migrated.foundations = foundations;
  else delete migrated.foundations;
  // Palette seeds saved as Color story args move into foundations (idempotent; design-value seeds are dropped).
  // Note: this changes the hash of such a configuration relative to a SavedVersion.hash / release hash stored
  // before the move; unmigrated configurations and every other configuration hash identically.
  return migrateGovernedFoundations(migrateStudioGradientShades(migrateStoryPalette(migrated)));
}

/**
 * Storage is scoped by system and configuration schema so brand drafts and revisions never
 * overwrite each other when several design systems share one Storybook origin.
 */
export function storageKeyForProfile(profile: string | { id: string }, schemaVersion = CONFIGURATION_SCHEMA_VERSION): string {
  const id = typeof profile === "string" ? profile : profile.id;
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) throw new Error(`Invalid design-system profile id "${id}"`);
  if (!Number.isInteger(schemaVersion) || schemaVersion < 1) throw new Error(`Invalid configuration schema version ${schemaVersion}`);
  return `uxms.${id}.configurations.v${schemaVersion}`;
}

export const DEFAULT_STORAGE_KEY = storageKeyForProfile("studio");
export const MAX_HISTORY = 20;

/**
 * Versioned configuration persistence. Saving increments the revision and keeps the last
 * MAX_HISTORY versions so any earlier revision can be restored.
 */
export class ConfigurationStore {
  constructor(
    private readonly storage: KeyValueStorage,
    private readonly key = DEFAULT_STORAGE_KEY,
    private readonly now: () => Date = () => new Date(),
  ) {}

  #read(): StoredDocument {
    const raw = this.storage.getItem(this.key);
    if (!raw) return { format: "uxms.configurations", formatVersion: 1, configurations: {} };
    try {
      const parsed = JSON.parse(raw) as StoredDocument;
      if (parsed.format !== "uxms.configurations" || typeof parsed.configurations !== "object") throw new Error("bad format");
      return parsed;
    } catch {
      throw new Error(`Stored configurations under "${this.key}" are unreadable`);
    }
  }

  #write(doc: StoredDocument) {
    this.storage.setItem(this.key, JSON.stringify(doc));
  }

  list(): Array<{ id: string; name: string; revision: number; savedAt: string }> {
    return Object.entries(this.#read().configurations).flatMap(([id, versions]) => {
      const last = versions[versions.length - 1];
      return last ? [{ id, name: last.configuration.name, revision: last.revision, savedAt: last.savedAt }] : [];
    });
  }

  history(id: string): SavedVersion[] {
    return [...(this.#read().configurations[id] ?? [])];
  }

  load(id: string, revision?: number): StudioConfiguration | undefined {
    const versions = this.#read().configurations[id] ?? [];
    const version = revision === undefined ? versions[versions.length - 1] : versions.find((v) => v.revision === revision);
    return version ? migrateConfiguration(version.configuration) : undefined;
  }

  activeId(): string | undefined {
    return this.#read().activeId;
  }

  loadActive(): StudioConfiguration | undefined {
    const id = this.activeId();
    return id ? this.load(id) : undefined;
  }

  save(config: StudioConfiguration): StudioConfiguration {
    const doc = this.#read();
    const versions = doc.configurations[config.id] ?? [];
    const latest = versions[versions.length - 1];
    const revision = Math.max(config.revision, latest?.revision ?? 0) + 1;
    const savedAt = this.now().toISOString();
    const saved: StudioConfiguration = JSON.parse(canonicalJson({ ...config, revision, updatedAt: savedAt })) as StudioConfiguration;
    doc.configurations[config.id] = [...versions, { revision, savedAt, hash: configurationHash(saved), configuration: saved }].slice(-MAX_HISTORY);
    doc.activeId = config.id;
    this.#write(doc);
    return saved;
  }

  remove(id: string) {
    const doc = this.#read();
    delete doc.configurations[id];
    if (doc.activeId === id) delete doc.activeId;
    this.#write(doc);
  }
}

export function exportConfigurationJson(config: StudioConfiguration): string {
  return `${JSON.stringify(JSON.parse(canonicalJson({ ...config, hash: configurationHash(config) })), null, 2)}\n`;
}

export function importConfigurationJson(json: string): StudioConfiguration {
  const parsed = JSON.parse(json) as Record<string, unknown>;
  delete parsed["hash"];
  return migrateConfiguration(parsed);
}
