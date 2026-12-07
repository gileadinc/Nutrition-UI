/**
 * The image studio and the nutrition calculator live on a separate AWS dev deployment from the rest
 * of the API. Each has its own base URL so they can be pointed at different services:
 *
 *   image studio  → NEXT_PUBLIC_IMAGE_API_BASE_URL     (e.g. …/dev/api/admin/images/preview)
 *   nutrition     → NEXT_PUBLIC_NUTRITION_API_BASE_URL (e.g. …/dev/api/nutrition/recipe)
 *
 * Either may be given with or without a trailing `/api`. `NEXT_PUBLIC_AI_API_BASE_URL` still works as
 * a shared fallback for both. Both default to the dev deployment below.
 */
const DEV = "https://xzowo99ws3.execute-api.us-east-1.amazonaws.com/dev";

function join(base: string, path: string): string {
  const root = base.trim().replace(/\/+$/, "").replace(/\/api$/, "");
  return `${root}${path.startsWith("/") ? path : `/${path}`}`;
}

/** Image studio endpoints (`/api/admin/images/*`). */
export function imageUrl(path: string): string {
  return join(process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL || process.env.NEXT_PUBLIC_AI_API_BASE_URL || DEV, path);
}

/** Nutrition calculator endpoints (`/api/nutrition/*`). */
export function nutritionUrl(path: string): string {
  return join(process.env.NEXT_PUBLIC_NUTRITION_API_BASE_URL || process.env.NEXT_PUBLIC_AI_API_BASE_URL || DEV, path);
}
