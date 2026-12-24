/** Runs `run` on the next animation frame, or after `fallbackMs` when frames are paused (hidden tab) or unavailable. Returns a cancel function. */
export function scheduleFrame(run: () => void, fallbackMs = 50): () => void {
  let done = false;
  let raf: number | undefined;
  const fire = () => {
    if (done) return;
    done = true;
    clearTimeout(timer);
    if (raf !== undefined) globalThis.cancelAnimationFrame?.(raf);
    run();
  };
  const timer = setTimeout(fire, typeof globalThis.requestAnimationFrame === "function" ? fallbackMs : 16);
  if (typeof globalThis.requestAnimationFrame === "function") raf = globalThis.requestAnimationFrame(fire);
  return () => {
    done = true;
    clearTimeout(timer);
    if (raf !== undefined) globalThis.cancelAnimationFrame?.(raf);
  };
}

/**
 * Keeps only the latest value per key and delivers them once per frame, so a drag that edits thirty times a second
 * recompiles and broadcasts once per frame. `flush()` delivers immediately (for save and teardown).
 */
export function frameBatched<K, V>(deliver: (key: K, value: V) => void, schedule: (run: () => void) => () => void = scheduleFrame) {
  const pending = new Map<K, V>();
  let cancel: (() => void) | undefined;
  const flush = () => {
    cancel?.();
    cancel = undefined;
    const entries = [...pending];
    pending.clear();
    for (const [key, value] of entries) deliver(key, value);
  };
  return {
    push(key: K, value: V) {
      pending.set(key, value);
      cancel ??= schedule(() => { cancel = undefined; flush(); });
    },
    flush,
  };
}
