/**
 * Beta-tester sign-up collection.
 *
 * The backend is untouched: the landing page only collects beta interest and posts it to the
 * Creva lead form (`POST …/api/form/create`). Override the URL with `NEXT_PUBLIC_CREVA_FORM_URL`.
 * Production origins must be on that endpoint's CORS allow-list, and it requires every field below
 * to be non-empty.
 *
 * reCAPTCHA: that endpoint will verify `recaptchaToken` once Dagi's change merges, and it has no off
 * switch, so a request without a token will fail from then on. Until the timing is agreed the token is
 * left out; set `NEXT_PUBLIC_RECAPTCHA_BETA_FORM=true` (and redeploy) when his change goes live.
 */

import { getRecaptchaToken, isRetryableCaptchaCode, recaptchaMessage } from "@/lib/recaptcha";
import { ApiError } from "@/lib/api/ApiError";

export interface BetaSignup {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  /** How the person heard about ForkThis (free text, optional in the form). */
  source?: string;
}

export const DEFAULT_CREVA_FORM_URL =
  "https://xzowo99ws3.execute-api.us-east-1.amazonaws.com/dev/api/form/create";

/** Project tag sent as `source` so Creva can tell ForkThis sign-ups apart. */
export const PROJECT_SOURCE = "ForkThis";

export class BetaSignupError extends Error {}

function clean(value: string | undefined): string {
  return (value ?? "").trim();
}

/** Sends the sign-up. Throws `BetaSignupError` with a user-presentable message on failure. */
export async function submitBetaSignup(
  data: BetaSignup,
  url: string = process.env.NEXT_PUBLIC_CREVA_FORM_URL || DEFAULT_CREVA_FORM_URL,
): Promise<void> {
  const useCaptcha = process.env.NEXT_PUBLIC_RECAPTCHA_BETA_FORM === "true";
  let response = await post(
    url,
    data,
    useCaptcha ? await getRecaptchaToken("beta_signup") : undefined,
  );
  // A token is single-use: if it was missing, bad or expired, ask for a new one and send once more.
  if (!response.ok && useCaptcha && isRetryableCaptchaCode(await errorCodeOf(response))) {
    response = await post(url, data, await getRecaptchaToken("beta_signup"));
  }
  if (!response.ok) throw failure(response.status, await errorCodeOf(response));
}

function failure(status: number, code?: string): BetaSignupError {
  const captcha = recaptchaMessage(new ApiError("", { kind: "api", status, code }));
  return new BetaSignupError(
    captcha ?? "Something went wrong sending your details. Please try again.",
  );
}

/** The `code` field of an error response, if it sent one. */
async function errorCodeOf(response: Response): Promise<string | undefined> {
  try {
    const body: unknown = await response.clone().json();
    const code = (body as { code?: unknown } | null)?.code;
    return typeof code === "string" ? code : undefined;
  } catch {
    return undefined;
  }
}

async function post(
  url: string,
  data: BetaSignup,
  recaptchaToken: string | undefined,
): Promise<Response> {
  try {
    return await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        firstname: clean(data.firstName),
        lastname: clean(data.lastName),
        emailaddress: clean(data.email),
        phonenumber: clean(data.phone),
        howdidyouhearaboutus: ["ForkThis beta", clean(data.source)].filter(Boolean).join(" — "),
        // Lets the backend separate sign-ups by project (defaults to "creva" when omitted).
        source: PROJECT_SOURCE,
        recaptchaToken,
      }),
    });
  } catch {
    // Network failure, or the page's origin isn't on the endpoint's CORS allow-list.
    throw new BetaSignupError("Couldn’t reach the server. Check your connection and try again.");
  }
}
