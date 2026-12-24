import { COLOR_MODES, CONTRAST_LEVELS, FOUNDATION_FIELDS, flattenFoundations, foundationTargetPaths, foundationValueFromToken, type ColorMode, type ContrastLevel, type FoundationValue } from "@uxms/token-registry";
import { resolvedCssValue } from "@uxms/token-resolver";
import { checkContrast, checkFoundationValue, DEFAULT_CONTRAST_PAIRS, type ContrastPair, type ValidationIssue } from "@uxms/validation-engine";
import type { StudioContext } from "./context.js";
import { compileTheme, type CompileTarget, type TokenConfiguration } from "./tokens.js";

export interface FoundationContrastOptions {
  /** Theme ids to check (default: every theme in the context). */
  themes?: readonly string[];
  modes?: readonly ColorMode[];
  contrasts?: readonly ContrastLevel[];
  pairs?: readonly ContrastPair[];
}

/**
 * WCAG contrast regressions caused by color foundations (seeds, focus ring), checked across
 * themes × light/dark × standard/more contrast with the same pairs as the QA panel. A failing pair
 * is reported only when it passes without the configuration's foundations. Intended for save,
 * release and debounced QA runs, not for every keystroke.
 */
export function foundationContrastIssues(config: TokenConfiguration, ctx: StudioContext, options: FoundationContrastOptions = {}): ValidationIssue[] {
  const fields = ctx.foundations ?? FOUNDATION_FIELDS;
  const owners = new Map<string, string>();
  for (const [path, value] of flattenFoundations(config.foundations, fields)) {
    const field = fields.get(path);
    if (!field || field.type !== "color" || checkFoundationValue(field, value) !== undefined) continue;
    for (const target of foundationTargetPaths(field)) owners.set(target, path);
  }
  if (!owners.size) return [];
  const baseline: TokenConfiguration = { ...config, foundations: undefined };
  const issues: ValidationIssue[] = [];
  for (const theme of ctx.themes) {
    if (options.themes && !options.themes.includes(theme.id)) continue;
    for (const mode of options.modes ?? COLOR_MODES) {
      for (const contrast of options.contrasts ?? CONTRAST_LEVELS) {
        const target: CompileTarget = { themeId: theme.id, mode, density: "comfortable", contrast };
        const result = compileTheme(target, config, ctx);
        const failing = checkContrast((path) => resolvedCssValue(result, path), options.pairs ?? DEFAULT_CONTRAST_PAIRS).filter((pair) => !pair.passes);
        if (!failing.length) continue;
        const before = compileTheme(target, baseline, ctx);
        const passedBefore = new Set(checkContrast((path) => resolvedCssValue(before, path), failing).filter((pair) => pair.passes).map((pair) => `${pair.foreground}|${pair.background}`));
        for (const pair of failing) {
          if (!passedBefore.has(`${pair.foreground}|${pair.background}`)) continue;
          const chain = [...(result.tokens.get(pair.foreground)?.aliasChain ?? []), ...(result.tokens.get(pair.background)?.aliasChain ?? [])];
          const owner = chain.map((path) => owners.get(path)).find((path) => path !== undefined);
          const where = `${theme.label} · ${mode}${contrast === "more" ? " · high contrast" : ""}`;
          issues.push({
            severity: "error",
            code: "foundation-contrast",
            path: owner ? `foundations.${owner}` : "foundations",
            message: `${where}: ${pair.usage} is ${pair.ratio?.toFixed(2) ?? "unmeasurable"}:1 (needs ${pair.minimum}:1).`,
          });
        }
      }
    }
  }
  return issues;
}

/**
 * Design values (no foundations applied) of every exposed foundation field for one target, in field
 * units. Use them to show the unedited value of a bound control; never the "inherit" sentinel.
 */
export function foundationDesignValues(target: CompileTarget, config: TokenConfiguration | undefined, ctx: StudioContext): Map<string, FoundationValue> {
  const result = compileTheme(target, config ? { ...config, foundations: undefined } : undefined, ctx);
  const values = new Map<string, FoundationValue>();
  for (const [path, field] of ctx.foundations ?? FOUNDATION_FIELDS) {
    const value = field.design ?? foundationValueFromToken(field, result.tokens.get(path)?.value);
    if (value !== undefined) values.set(path, value);
  }
  return values;
}
