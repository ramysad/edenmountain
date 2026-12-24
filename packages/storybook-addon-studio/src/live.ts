/**
 * Pushes every Studio draft to the configuration server's live channel (`PUT /api/:system/live`) so applications
 * outside Storybook re-render with the edit. Pushes are debounced, and only attempted after a
 * successful health probe so a missing server costs one request per probe interval instead of one per edit.
 */
import type { StudioConfiguration } from "@uxms/validation-engine";

const PROBE_INTERVAL_MS = 30_000;
const DEBOUNCE_MS = 150;

export class LivePublisher {
  #available: boolean | undefined;
  #probedAt = 0;
  #probing: Promise<boolean> | undefined;
  #pending = new Map<string, StudioConfiguration>();
  #timer: ReturnType<typeof setTimeout> | undefined;

  constructor(private readonly serverUrl: string | undefined, private readonly fetcher: typeof fetch = (...args) => fetch(...args)) {}

  push(systemId: string, configuration: StudioConfiguration) {
    if (!this.serverUrl) return;
    this.#pending.set(systemId, configuration);
    clearTimeout(this.#timer);
    this.#timer = setTimeout(() => void this.#flush(), DEBOUNCE_MS);
  }

  async #reachable(): Promise<boolean> {
    if (this.#available !== undefined && Date.now() - this.#probedAt < PROBE_INTERVAL_MS) return this.#available;
    this.#probing ??= this.fetcher(`${this.serverUrl}/api/health`, { signal: AbortSignal.timeout(1500) })
      .then((response) => response.ok, () => false)
      .then((ok) => {
        this.#available = ok;
        this.#probedAt = Date.now();
        this.#probing = undefined;
        return ok;
      });
    return this.#probing;
  }

  async #flush() {
    const batch = [...this.#pending];
    this.#pending.clear();
    if (!batch.length) return;
    if (!(await this.#reachable())) {
      // Keep the newest draft per system and retry once the probe interval has passed.
      for (const [systemId, configuration] of batch) if (!this.#pending.has(systemId)) this.#pending.set(systemId, configuration);
      clearTimeout(this.#timer);
      this.#timer = setTimeout(() => void this.#flush(), PROBE_INTERVAL_MS);
      return;
    }
    for (const [systemId, configuration] of batch) {
      try {
        const response = await this.fetcher(`${this.serverUrl}/api/${encodeURIComponent(systemId)}/live`, {
          method: "PUT",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(configuration),
        });
        if (!response.ok) throw new Error(String(response.status));
      } catch {
        // Server went away: re-probe before the next push.
        this.#available = undefined;
      }
    }
  }
}
