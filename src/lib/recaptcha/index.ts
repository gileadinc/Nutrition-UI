import { isApiError } from "@/lib/api/ApiError";

/**
 * Google reCAPTCHA v2, the "I'm not a robot" checkbox (NLA-162), used on the beta sign-up form.
 *
 * The token is sent as `recaptchaToken` in the JSON body. It works once and expires after 2 minutes.
 * The checkbox only protects anything once the endpoint verifies the token with the matching secret key.
 *
 * With no key configured for the host there is no checkbox and requests go out without a token.
 */

/**
 * Site keys come from the environment only (they are public, but they differ per environment and
 * are issued per domain). They must be v2 checkbox keys; a v3 key makes the widget show an error,
 * which is why these have their own names. The names must be written out in full so Next.js can
 * inline them into the browser bundle.
 */
function envKey(which: "dev" | "staging" | "prod"): string | null {
  const value =
    which === "dev"
      ? process.env.NEXT_PUBLIC_RECAPTCHA_CHECKBOX_SITE_KEY_DEV
      : which === "staging"
        ? process.env.NEXT_PUBLIC_RECAPTCHA_CHECKBOX_SITE_KEY_STAGING
        : process.env.NEXT_PUBLIC_RECAPTCHA_CHECKBOX_SITE_KEY_PROD;
  return value?.trim() || null;
}

/**
 * The site key for the page's host, or null when none is configured for it. localhost uses the dev
 * key, *.vercel.app the staging key, and anything else is treated as production.
 */
export function siteKeyFor(hostname: string): string | null {
  const host = hostname.toLowerCase();
  if (
    host === "localhost" ||
    host === "127.0.0.1" ||
    host === "[::1]" ||
    host.endsWith(".localhost")
  ) {
    return envKey("dev");
  }
  if (host === "vercel.app" || host.endsWith(".vercel.app")) return envKey("staging");
  return envKey("prod");
}

export interface Grecaptcha {
  ready(callback: () => void): void;
  render(
    container: HTMLElement,
    parameters: {
      sitekey: string;
      size?: "normal" | "compact";
      callback?: (token: string) => void;
      "expired-callback"?: () => void;
      "error-callback"?: () => void;
    },
  ): number;
  reset(widgetId?: number): void;
}

declare global {
  interface Window {
    grecaptcha?: Grecaptcha;
  }
}

let loading: Promise<Grecaptcha | null> | null = null;

/** Loads Google's script once. Resolves to null if it can't be loaded (blocked, offline). */
export function loadRecaptcha(): Promise<Grecaptcha | null> {
  if (loading) return loading;
  loading = new Promise((resolve) => {
    const script = document.createElement("script");
    script.src = "https://www.google.com/recaptcha/api.js?render=explicit";
    script.async = true;
    script.onload = () => {
      const grecaptcha = window.grecaptcha;
      if (grecaptcha) grecaptcha.ready(() => resolve(grecaptcha));
      else resolve(null);
    };
    script.onerror = () => {
      // Let the next form that opens try again.
      loading = null;
      script.remove();
      resolve(null);
    };
    document.head.appendChild(script);
  });
  return loading;
}

const REJECTED = new Set(["CAPTCHA_REQUIRED", "CAPTCHA_INVALID", "CAPTCHA_EXPIRED"]);

/** A message for the person when the check fails, or `null` when `error` isn't a reCAPTCHA error. */
export function recaptchaMessage(error: unknown): string | null {
  if (!isApiError(error)) return null;
  if (error.code === "CAPTCHA_UNAVAILABLE") {
    return "We can’t check that you’re a real person right now. Please try again later.";
  }
  if (REJECTED.has(error.code)) {
    return "We couldn’t confirm that you’re a real person. Tick the box and try again.";
  }
  return null;
}
