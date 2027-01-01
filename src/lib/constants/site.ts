const PRODUCTION_URL = "https://www.forkthisapp.com";
const LOCAL_URL = "http://localhost:3000";

/** A production build never publishes a localhost address, even if the variable is missing or was copied from a dev setup. */
function resolveSiteUrl(): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/+$/, "");
  if (process.env.NODE_ENV !== "production") return configured || LOCAL_URL;
  return !configured || /\/\/(localhost|127\.0\.0\.1)(:|\/|$)/.test(configured) ? PRODUCTION_URL : configured;
}

/** Absolute site origin (no trailing slash), used for canonical URLs, OG/Twitter images and sitemap/robots. */
export const SITE_URL = resolveSiteUrl();

export const SITE_NAME = "ForkThis!";
export const SITE_DESCRIPTION =
  "ForkThis! — what to order and what to cook, shaped around your goal and your day.";
