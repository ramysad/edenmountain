import type { DesignToken, FlatToken, TokenGroup, TokenSet, TokenType } from "./types.js";

export function isToken(node: unknown): node is DesignToken {
  return typeof node === "object" && node !== null && "$value" in node;
}

/** Flattens a DTCG group into dot paths, inheriting `$type` from ancestor groups. */
export function flattenTokens(set: TokenSet): FlatToken[] {
  const out: FlatToken[] = [];
  const walk = (node: TokenGroup, path: string[], inheritedType: TokenType | undefined) => {
    const groupType = (node.$type as TokenType | undefined) ?? inheritedType;
    for (const [key, child] of Object.entries(node)) {
      if (key.startsWith("$") || child === undefined) continue;
      const childPath = [...path, key];
      if (isToken(child)) {
        const token: FlatToken = {
          path: childPath.join("."),
          value: child.$value,
          type: child.$type ?? groupType,
          setId: set.id,
          layer: set.layer,
        };
        if (child.$description) token.description = child.$description;
        if (child.$extensions) token.extensions = child.$extensions;
        out.push(token);
      } else if (typeof child === "object") {
        walk(child as TokenGroup, childPath, groupType);
      }
    }
  };
  walk(set.tokens, [], undefined);
  return out;
}

export const ALIAS_PATTERN = /^\{([^{}]+)\}$/;

export function aliasTarget(value: unknown): string | undefined {
  return typeof value === "string" ? ALIAS_PATTERN.exec(value)?.[1] : undefined;
}

export function alias(path: string): string {
  return `{${path}}`;
}
