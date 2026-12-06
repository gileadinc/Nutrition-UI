/**
 * The image-studio and nutrition-calculator endpoints live on a separate AWS dev deployment from
 * the rest of the API. Set `NEXT_PUBLIC_AI_API_BASE_URL` to point at it (with or without a trailing
 * `/api`); when unset they fall back to the main `NEXT_PUBLIC_API_BASE_URL`.
 *
 * Returns an absolute URL the shared client passes through untouched, or the bare path when no
 * dedicated base is configured.
 */
export function aiUrl(path: string): string {
  const base = (process.env.NEXT_PUBLIC_AI_API_BASE_URL ?? "").trim().replace(/\/+$/, "");
  if (!base) return path;
  const root = base.replace(/\/api$/, "");
  return `${root}${path.startsWith("/") ? path : `/${path}`}`;
}
