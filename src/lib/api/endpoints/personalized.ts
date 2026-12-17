import { authHeader } from "@/lib/auth";
import { refreshSession } from "@/lib/auth/session";
import { ApiError } from "../ApiError";
import { apiClient } from "../client";
import type { Personalization } from "../models";

/** The `personalization` block of a list / similar / search response, when there is one. */
function personalizationOf(res: unknown): Personalization | undefined {
  if (!res || typeof res !== "object" || Array.isArray(res)) return undefined;
  return (res as { personalization?: Personalization }).personalization;
}

/**
 * GET for the endpoints that hide recipes and Fast Hacks conflicting with the signed-in user's saved
 * allergies and diet (NLA-160). The bearer token is what turns the filter on; without one the
 * endpoint works as before.
 *
 * `personalization.reason === "invalid_token"` means the token was rejected and the response is NOT
 * filtered. The token is refreshed and the call made once more. If that doesn't clear it the call
 * fails: unfiltered results would look safe to someone with an allergy.
 */
export async function getPersonalized<T>(path: string): Promise<T> {
  const headers = authHeader();
  const res = await apiClient.get<T>(path, { headers });
  if (!headers.Authorization || personalizationOf(res)?.reason !== "invalid_token") return res;

  if (await refreshSession()) {
    const retry = await apiClient.get<T>(path, { headers: authHeader() });
    if (personalizationOf(retry)?.reason !== "invalid_token") return retry;
  }
  throw new ApiError(
    "We couldn’t check this against your allergies and diet because your session needs refreshing. Sign in again and retry.",
    { kind: "api", status: 401, code: "invalid_token" },
  );
}
