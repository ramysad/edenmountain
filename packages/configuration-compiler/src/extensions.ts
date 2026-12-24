import { setBrandIcons, type BrandIconDefinition } from "@uxms/icon-engine";
import { extendValidationContext, type RegistryExtensions } from "@uxms/validation-engine";
import type { StudioContext } from "./context.js";

const cache = new WeakMap<StudioContext, WeakMap<RegistryExtensions, StudioContext>>();
let appliedIcons: readonly BrandIconDefinition[] | undefined;

/** The context without any configuration extensions. */
export function baseStudioContext(ctx: StudioContext): StudioContext {
  return (ctx.registryExtensions?.base as StudioContext | undefined) ?? ctx;
}

/**
 * Registries extended with a configuration's approved registrations. Results are cached per
 * extensions object, so callers can pass `configuration.registry` on every render.
 *
 * Brand icons render through a document-wide registry; the Studio profile keeps it in sync with
 * the latest extensions it was given.
 */
export function extendStudioContext(ctx: StudioContext, extensions: RegistryExtensions | undefined): StudioContext {
  const base = baseStudioContext(ctx);
  if (base.profile.id === "studio" && appliedIcons !== (extensions?.icons ?? EMPTY)) {
    appliedIcons = extensions?.icons ?? EMPTY;
    setBrandIcons(appliedIcons);
  }
  if (!extensions) return base;
  let perBase = cache.get(base);
  if (!perBase) cache.set(base, (perBase = new WeakMap()));
  let extended = perBase.get(extensions);
  if (!extended) perBase.set(extensions, (extended = extendValidationContext(base, extensions)));
  return extended;
}

const EMPTY: readonly BrandIconDefinition[] = [];
