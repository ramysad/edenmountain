import type { compileTheme } from "@uxms/configuration-compiler";

type Tokens = ReturnType<typeof compileTheme>["tokens"];

/**
 * Paths whose resolved value differs between the current configuration and the same theme without its slot and
 * foundation edits: the edited tokens plus every semantic and component token that follows them.
 */
export function editedTokenPaths(current: Tokens, baseline: Tokens): Set<string> {
  const edited = new Set<string>();
  for (const [path, token] of current) {
    if (JSON.stringify(token.value) !== JSON.stringify(baseline.get(path)?.value)) edited.add(path);
  }
  return edited;
}
