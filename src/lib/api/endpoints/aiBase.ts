/**
 * The image-studio and nutrition-calculator endpoints live on a separate AWS dev deployment from
 * the rest of the API. Set `NEXT_PUBLIC_AI_API_BASE_URL` to point at it (with or without a trailing
 * `/api`); when unset they use the dev deployment below.
 *
 * Returns an absolute URL the shared client passes through untouched.
 */
const DEFAULT_AI_API_BASE_URL = "https://xzowo99ws3.execute-api.us-east-1.amazonaws.com/dev";

export function aiUrl(path: string): string {
  const base = (process.env.NEXT_PUBLIC_AI_API_BASE_URL?.trim() || DEFAULT_AI_API_BASE_URL).replace(/\/+$/, "");
  const root = base.replace(/\/api$/, "");
  return `${root}${path.startsWith("/") ? path : `/${path}`}`;
}
