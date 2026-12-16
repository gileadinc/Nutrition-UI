/** Absolute site origin (no trailing slash), used for canonical URLs, OG/Twitter images and sitemap/robots. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(
  /\/+$/,
  "",
);

export const SITE_NAME = "ForkThis!";
export const SITE_DESCRIPTION =
  "ForkThis! — what to order and what to cook, shaped around your goal and your day.";
