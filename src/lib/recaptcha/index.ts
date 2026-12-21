import { useEffect } from "react";
import { isApiError } from "@/lib/api/ApiError";

/**
 * Google reCAPTCHA v3 (NLA-162).
 *
 * The API checks a `recaptchaToken` in the JSON body of sign-up, sign-in, forgot/reset password and
 * support tickets. A token works once and expires after 2 minutes, so every attempt asks for a new
 * one, including a retry after a wrong password. Wrap each call in `withRecaptcha`.
 *
 * There is one API and it uses the production key, so once its check is on, only tokens from the
 * production domains pass: localhost and Vercel previews get CAPTCHA_INVALID.
 */

/** Public by design (they ship in the page); one per environment, each registered for its own domains. */
export const SITE_KEYS = {
  /** localhost */
  dev: "6Lc_IUouAAAAABSTLTqr_093S0E5yBjrvjHLPPRq",
  /** *.vercel.app */
  staging: "6LdLIUouAAAAAOKix5AwO96MYgB3j762ZIhgqy_f",
  /** forkthisapp.com, .app, .org, .co */
  prod: "6LdTIUouAAAAAK_q8jM-_NEQDoiOtHg1CqO9Qow9",
} as const;

/** The site key for the page's host. Anything that isn't localhost or Vercel is treated as production. */
export function siteKeyFor(hostname: string): string {
  const host = hostname.toLowerCase();
  if (
    host === "localhost" ||
    host === "127.0.0.1" ||
    host === "[::1]" ||
    host.endsWith(".localhost")
  ) {
    return SITE_KEYS.dev;
  }
  if (host === "vercel.app" || host.endsWith(".vercel.app")) return SITE_KEYS.staging;
  return SITE_KEYS.prod;
}

function currentSiteKey(): string {
  return process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY || siteKeyFor(window.location.hostname);
}

interface Grecaptcha {
  ready(callback: () => void): void;
  execute(siteKey: string, options: { action: string }): Promise<string>;
}

declare global {
  interface Window {
    grecaptcha?: Grecaptcha;
  }
}

/** How long to wait for Google before sending the request without a token. */
const TIMEOUT_MS = 10000;

let loading: Promise<Grecaptcha | null> | null = null;

function load(): Promise<Grecaptcha | null> {
  if (typeof window === "undefined") return Promise.resolve(null);
  if (loading) return loading;
  loading = new Promise((resolve) => {
    const script = document.createElement("script");
    script.src = `https://www.google.com/recaptcha/api.js?render=${encodeURIComponent(currentSiteKey())}`;
    script.async = true;
    script.onload = () => {
      const grecaptcha = window.grecaptcha;
      if (grecaptcha) grecaptcha.ready(() => resolve(grecaptcha));
      else resolve(null);
    };
    script.onerror = () => {
      // Blocked or offline: let the next attempt try again.
      loading = null;
      script.remove();
      resolve(null);
    };
    document.head.appendChild(script);
  });
  return loading;
}

function within<T>(promise: Promise<T>, ms: number): Promise<T | null> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => resolve(null), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

/** Loads the reCAPTCHA script now, so its badge shows and the first submit isn't slowed down. */
export function preloadRecaptcha(): void {
  void load();
}

/** Call from a form's screen so the script is ready before the person submits. */
export function useRecaptchaPreload(): void {
  useEffect(() => {
    preloadRecaptcha();
  }, []);
}

/**
 * A new single-use token for `action`, or `undefined` if Google couldn't be reached (blocked script,
 * offline). Never throws: the request is then sent without a token and the API decides — it accepts
 * that while its check is off and answers CAPTCHA_REQUIRED once it is on.
 */
export async function getRecaptchaToken(action: string): Promise<string | undefined> {
  try {
    const grecaptcha = await within(load(), TIMEOUT_MS);
    if (!grecaptcha) return undefined;
    const token = await within(grecaptcha.execute(currentSiteKey(), { action }), TIMEOUT_MS);
    return token || undefined;
  } catch {
    return undefined;
  }
}

/** Errors that a fresh token can fix. */
const RETRYABLE = new Set(["CAPTCHA_REQUIRED", "CAPTCHA_INVALID", "CAPTCHA_EXPIRED"]);

export function isRetryableCaptchaCode(code: string | undefined): boolean {
  return code !== undefined && RETRYABLE.has(code);
}

/**
 * Runs `send` with a new token. If the API says the token was missing, bad or expired, gets another
 * and sends once more. `send` must put the token in the JSON body as `recaptchaToken`.
 */
export async function withRecaptcha<T>(
  action: string,
  send: (recaptchaToken: string | undefined) => Promise<T>,
): Promise<T> {
  try {
    return await send(await getRecaptchaToken(action));
  } catch (err) {
    if (!isApiError(err) || !RETRYABLE.has(err.code)) throw err;
    return send(await getRecaptchaToken(action));
  }
}

/** A message for the person when the check fails, or `null` when `error` isn't a reCAPTCHA error. */
export function recaptchaMessage(error: unknown): string | null {
  if (!isApiError(error)) return null;
  if (error.code === "CAPTCHA_UNAVAILABLE") {
    return "We can’t check that you’re a real person right now. Please try again later.";
  }
  if (RETRYABLE.has(error.code)) {
    return "We couldn’t confirm that you’re a real person. Reload the page and try again.";
  }
  return null;
}
