/** The recipe details sent along with an image request. */
export interface RecipeContext {
  title: string;
  description?: string;
  category?: string;
  ingredients: string[];
}

const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

/**
 * The image API's `customPrompt` replaces its built-in template, so the model would otherwise see only
 * what the editor typed. This appends the recipe's own details so a short instruction like
 * "oat based, less sugar" still produces the right dish. The API documents no separate recipe field.
 */
export function withRecipeContext(userPrompt: string, ctx: RecipeContext): string {
  const lines = [
    ctx.title.trim() && `Dish: ${ctx.title.trim()}`,
    ctx.category?.trim() && `Category: ${ctx.category.trim()}`,
    ctx.description?.trim() && `Description: ${clip(ctx.description.trim(), 300)}`,
    ctx.ingredients.length > 0 && `Ingredients: ${clip(ctx.ingredients.slice(0, 15).join("; "), 600)}`,
  ].filter(Boolean);
  const base = userPrompt.trim();
  if (lines.length === 0) return base;
  return `${base}\n\nRecipe details (depict this dish accurately):\n${lines.join("\n")}`;
}
