import type { StudioContext } from "@uxms/configuration-compiler";
import { validateValues } from "@uxms/validation-engine";

/**
 * Recipes are offered per component, and only when every value they set is approved in the
 * current system (a recipe may name a choice the selected profile does not expose).
 */
export interface RecipeOption {
  id: string;
  label: string;
  description: string;
  fits: boolean;
  /** Why the recipe does not fit this system. */
  problem?: string;
}

export function recipeOptions(ctx: StudioContext, componentId: string): RecipeOption[] {
  const def = ctx.components.get(componentId);
  if (!def) return [];
  return ctx.recipes.list(componentId).map((recipe) => {
    const problem = validateValues(def, recipe.values, ctx).find((issue) => issue.severity === "error");
    return { id: recipe.id, label: recipe.label, description: recipe.description, fits: !problem, ...(problem ? { problem: problem.message } : {}) };
  });
}

export function recipeFits(ctx: StudioContext, recipeId: string): boolean {
  const recipe = ctx.recipes.get(recipeId);
  if (!recipe) return false;
  return recipeOptions(ctx, recipe.component).some((option) => option.id === recipeId && option.fits);
}
