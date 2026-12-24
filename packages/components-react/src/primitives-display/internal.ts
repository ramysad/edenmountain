import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";

export function cx(...names: Array<string | false | null | undefined>): string {
  return names.filter(Boolean).join(" ");
}

export function mergeStyle(tokens: Record<string, string>, style: CSSProperties | undefined, extra?: Record<string, string | number | undefined>): CSSProperties {
  return { ...(tokens as CSSProperties), ...(extra as CSSProperties | undefined), ...style };
}

export type CopyStatus = "idle" | "copied" | "failed";

/**
 * Writes text to the clipboard when the API is available and exposes a status for a polite live region.
 * The status resets after `resetMs`, so a repeated copy is announced again.
 */
export function useClipboardCopy(resetMs = 2000) {
  const [status, setStatus] = useState<CopyStatus>("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const copy = useCallback(
    async (text: string) => {
      clearTimeout(timer.current);
      setStatus("idle");
      let ok = false;
      try {
        const clipboard = typeof navigator !== "undefined" ? navigator.clipboard : undefined;
        if (clipboard?.writeText) {
          await clipboard.writeText(text);
          ok = true;
        }
      } catch {
        ok = false;
      }
      setStatus(ok ? "copied" : "failed");
      timer.current = setTimeout(() => setStatus("idle"), resetMs);
      return ok;
    },
    [resetMs],
  );
  return { status, copy };
}
