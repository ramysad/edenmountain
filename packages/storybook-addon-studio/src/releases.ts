import {
  BrowserReleaseStorage,
  HttpReleaseStorage,
  ReleaseError,
  approveRelease,
  createReleaseState,
  publishRelease,
  rejectRelease,
  releaseArtifacts,
  rollbackRelease,
  submitRelease,
  type KeyValueLike,
  type ReleaseArtifacts,
  type ReleaseState,
  type ReleaseStorage,
} from "@uxms/configuration-compiler";
import type { Actor } from "@uxms/token-registry";
import type { StudioStateStore } from "./store.js";

export const DEFAULT_CONFIG_SERVER_URL = "http://127.0.0.1:6010";

export interface ReleaseView {
  state: ReleaseState;
  backend: ReleaseStorage["kind"];
  backendLabel: string;
  loading: boolean;
  busy: boolean;
  message: string | undefined;
}

/**
 * Release workflow for one Studio store. History lives on the local configuration server when it
 * answers, otherwise in browser storage. Publishing writes release artifacts to the server.
 */
export class ReleaseManager {
  #view: ReleaseView;
  #storage: ReleaseStorage;
  #listeners = new Set<(view: ReleaseView) => void>();
  #lastMirrored = -1;

  constructor(
    readonly store: StudioStateStore,
    fallback: ReleaseStorage,
    private readonly detectServer: () => Promise<ReleaseStorage | undefined> = async () => undefined,
  ) {
    this.#storage = fallback;
    this.#view = { state: createReleaseState(), backend: fallback.kind, backendLabel: fallback.label, loading: true, busy: false, message: undefined };
  }

  static forBrowser(store: StudioStateStore, storage: KeyValueLike, serverUrl: string | undefined = DEFAULT_CONFIG_SERVER_URL): ReleaseManager {
    const systemId = store.baseCtx.profile.id;
    const fallback = new BrowserReleaseStorage(storage, `uxms.${systemId}.releases.v1`);
    return new ReleaseManager(store, fallback, () => (serverUrl ? HttpReleaseStorage.detect(serverUrl, systemId) : Promise.resolve(undefined)));
  }

  get view(): ReleaseView {
    return this.#view;
  }

  subscribe(listener: (view: ReleaseView) => void): () => void {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  #set(patch: Partial<ReleaseView>) {
    this.#view = { ...this.#view, ...patch };
    this.#listeners.forEach((l) => l(this.#view));
  }

  #initialising: Promise<void> | undefined;

  /** Connects once (server detection, history load, save mirroring); safe to call on every render. */
  ensureInit(): Promise<void> {
    return (this.#initialising ??= this.init());
  }

  async init(): Promise<void> {
    const server = await this.detectServer();
    if (server) this.#storage = server;
    try {
      const state = await this.#storage.load();
      this.#set({ state, backend: this.#storage.kind, backendLabel: this.#storage.label, loading: false });
    } catch (error) {
      this.#set({ loading: false, backend: this.#storage.kind, backendLabel: this.#storage.label, message: `Could not load releases: ${(error as Error).message}` });
    }
    this.#lastMirrored = this.store.state.saved?.revision ?? -1;
    this.store.subscribe((state) => {
      const saved = state.saved;
      if (!saved || saved.revision === this.#lastMirrored || !(this.#storage instanceof HttpReleaseStorage)) return;
      this.#lastMirrored = saved.revision;
      this.#storage.saveConfiguration(saved).catch((error: Error) => this.#set({ message: `Saved locally; server copy failed: ${error.message}` }));
    });
  }

  async #run(label: string, change: (state: ReleaseState) => ReleaseState, artifacts?: (state: ReleaseState) => { id: string; live: boolean } | undefined): Promise<boolean> {
    if (this.#view.busy) return false;
    let next: ReleaseState;
    try {
      next = change(this.#view.state);
    } catch (error) {
      this.#set({ message: error instanceof ReleaseError ? error.message : `Failed: ${(error as Error).message}` });
      return false;
    }
    this.#set({ busy: true, message: undefined });
    try {
      const target = artifacts?.(next);
      if (target && this.#storage.writeArtifacts) {
        await this.#storage.writeArtifacts(target.id, this.artifacts(target.id, next)!, target.live);
      }
      await this.#storage.save(next);
      this.#set({ state: next, busy: false, message: label });
      return true;
    } catch (error) {
      this.#set({ busy: false, message: `Not saved: ${(error as Error).message}` });
      return false;
    }
  }

  submit(actor: Actor, note: string): Promise<boolean> {
    const { saved, dirty, issues } = this.store.state;
    if (!saved) return this.#run("", () => { throw new ReleaseError("Save the configuration before submitting it for release."); });
    if (dirty) return this.#run("", () => { throw new ReleaseError("Save or discard draft changes first; releases are made from saved revisions."); });
    return this.#run(`Submitted revision ${saved.revision} for approval.`, (state) => submitRelease(state, saved, this.store.ctx, actor, { note, issues }));
  }

  approve(id: string, actor: Actor, note = ""): Promise<boolean> {
    return this.#run(`Approved ${id}.`, (state) => approveRelease(state, id, actor, { note }));
  }

  reject(id: string, actor: Actor, note: string): Promise<boolean> {
    return this.#run(`Rejected ${id}.`, (state) => rejectRelease(state, id, actor, { note }));
  }

  publish(id: string, actor: Actor): Promise<boolean> {
    return this.#run(`Published ${id}.`, (state) => publishRelease(state, id, actor), () => ({ id, live: true }));
  }

  rollback(id: string, actor: Actor, note = ""): Promise<boolean> {
    return this.#run(`Rolled back to ${id}.`, (state) => rollbackRelease(state, id, actor, { note }), () => ({ id, live: true }));
  }

  /** Distribution files for a release (also offered as downloads in browser mode). */
  artifacts(id: string, state = this.#view.state): ReleaseArtifacts | undefined {
    const release = state.releases.find((r) => r.id === id);
    return release ? releaseArtifacts(release, this.store.baseCtx) : undefined;
  }
}
