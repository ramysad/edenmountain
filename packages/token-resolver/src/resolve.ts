import { aliasTarget, flattenTokens, isTypeCompatible, oklchScaleStep, type FlatToken, type TokenLayer, type TokenSet, type TokenType, type TokenValue } from "@uxms/token-registry";

export interface Definition {
  setId: string;
  layer: TokenLayer;
  raw: TokenValue;
}

export interface ResolvedToken {
  extensions?: Record<string, unknown>;
  path: string;
  type: TokenType | undefined;
  /** Fully resolved value with every alias replaced. `undefined` when resolution failed. */
  value: TokenValue | undefined;
  /** Value as declared by the winning set. */
  raw: TokenValue;
  setId: string;
  layer: TokenLayer;
  description?: string;
  /** Direct alias chain, starting with this token: [this, target, target's target, ...]. */
  aliasChain: string[];
  /** Every alias referenced anywhere in the raw value (including inside composites). */
  references: string[];
  /** Earlier definitions this token overrides (lowest precedence first). */
  overridden: Definition[];
}

export type ResolveIssueCode = "missing-reference" | "cycle" | "type-mismatch";
export interface ResolveIssue {
  severity: "error" | "warning";
  code: ResolveIssueCode;
  path: string;
  message: string;
  chain?: string[];
}

export interface ResolveResult {
  tokens: Map<string, ResolvedToken>;
  issues: ResolveIssue[];
  /** Ordered set ids used to produce this result. */
  stack: string[];
}

function collectRefs(value: unknown, out: string[]): void {
  const target = aliasTarget(value);
  if (target) out.push(target);
  else if (Array.isArray(value)) value.forEach((v) => collectRefs(v, out));
  else if (value && typeof value === "object") Object.values(value).forEach((v) => collectRefs(v, out));
}

/**
 * Merges token sets (lowest precedence first) and resolves aliases.
 * Missing references and cycles are reported rather than thrown so tooling can display them.
 */
export function resolveTokenSets(sets: readonly TokenSet[]): ResolveResult {
  const winners = new Map<string, FlatToken>();
  const history = new Map<string, Definition[]>();
  for (const set of sets) {
    for (const token of flattenTokens(set)) {
      const previous = winners.get(token.path);
      if (previous) {
        const list = history.get(token.path) ?? [];
        list.push({ setId: previous.setId, layer: previous.layer, raw: previous.value });
        history.set(token.path, list);
        // An override without $type keeps the type declared lower in the stack.
        if (token.type === undefined) token.type = previous.type;
      }
      winners.set(token.path, token);
    }
  }

  const issues: ResolveIssue[] = [];
  const reported = new Set<string>();
  const report = (issue: ResolveIssue) => {
    const key = `${issue.code}:${issue.path}`;
    if (!reported.has(key)) {
      reported.add(key);
      issues.push(issue);
    }
  };
  const resolved = new Map<string, ResolvedToken>();
  const failed = Symbol("failed");

  const resolveValue = (value: unknown, stack: string[]): unknown => {
    const target = aliasTarget(value);
    if (target) {
      const token = resolvePath(target, stack);
      return token?.value === undefined ? failed : token.value;
    }
    if (Array.isArray(value)) {
      const items = value.map((v) => resolveValue(v, stack));
      return items.includes(failed) ? failed : items;
    }
    if (value && typeof value === "object") {
      const entries = Object.entries(value).map(([k, v]) => [k, resolveValue(v, stack)] as const);
      return entries.some(([, v]) => v === failed) ? failed : Object.fromEntries(entries);
    }
    return value;
  };

  const resolvePath = (path: string, stack: string[]): ResolvedToken | undefined => {
    const cached = resolved.get(path);
    if (cached) return cached;
    const from = stack[stack.length - 1] ?? path;
    if (stack.includes(path)) {
      const chain = [...stack.slice(stack.indexOf(path)), path];
      for (const member of chain) report({ severity: "error", code: "cycle", path: member, message: `Alias cycle: ${chain.join(" → ")}`, chain });
      return undefined;
    }
    const flat = winners.get(path);
    if (!flat) {
      report({ severity: "error", code: "missing-reference", path: from, message: `"${from}" references missing token "${path}"`, chain: [...stack, path] });
      return undefined;
    }
    const nextStack = [...stack, path];
    const references: string[] = [];
    collectRefs(flat.value, references);
    const direct = aliasTarget(flat.value);
    let type = flat.type;
    let aliasChain = [path];
    let extensions = flat.extensions;
    if (direct) {
      const target = resolvePath(direct, nextStack);
      if (target) {
        if (target.extensions) extensions = { ...target.extensions, ...extensions };
        aliasChain = [path, ...target.aliasChain];
        if (type === undefined) type = target.type;
        else if (target.type !== undefined && !isTypeCompatible(type, target.type)) {
          report({ severity: "error", code: "type-mismatch", path, message: `"${path}" is ${type} but aliases ${target.type} token "${direct}"` });
        }
      }
    }
    let value = resolveValue(flat.value, nextStack);
    const source = flat.extensions?.["studio.gradientSource"];
    if (source && typeof source === "object" && typeof value === "string" && /^#[\da-f]{6}$/i.test(value)) {
      const { shade } = source as { shade: number; anchor: number };
      value = oklchScaleStep(value, shade);
    }
    if (resolved.has(path)) return resolved.get(path);
    const token: ResolvedToken = {
      path,
      type,
      ...(extensions ? { extensions } : {}),
      value: value === failed ? undefined : (value as TokenValue),
      raw: flat.value,
      setId: flat.setId,
      layer: flat.layer,
      aliasChain,
      references,
      overridden: history.get(path) ?? [],
    };
    if (flat.description) token.description = flat.description;
    // Failed tokens stay visible to tooling with `value: undefined`.
    resolved.set(path, token);
    return token;
  };

  for (const path of winners.keys()) resolvePath(path, []);
  return { tokens: resolved, issues, stack: sets.map((s) => s.id) };
}

/** Paths whose resolved value depends (directly or transitively) on `path`. */
export function dependentsOf(result: ResolveResult, path: string): string[] {
  const reverse = new Map<string, string[]>();
  for (const token of result.tokens.values()) {
    for (const ref of token.references) reverse.set(ref, [...(reverse.get(ref) ?? []), token.path]);
  }
  const seen = new Set<string>();
  const queue = [path];
  while (queue.length) {
    for (const dep of reverse.get(queue.shift()!) ?? []) {
      if (!seen.has(dep)) {
        seen.add(dep);
        queue.push(dep);
      }
    }
  }
  return [...seen].sort();
}
