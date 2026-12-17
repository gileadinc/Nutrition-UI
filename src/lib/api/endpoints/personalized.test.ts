import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearSession, setSession } from "@/lib/auth/session";
import { refreshSession } from "@/lib/auth/session";
import { isApiError } from "../ApiError";
import { listRecipes } from "./recipes";

vi.mock("@/lib/auth/session", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/auth/session")>()),
  refreshSession: vi.fn(),
}));

const page = (personalization: object) =>
  new Response(
    JSON.stringify({
      success: true,
      data: { items: [], pagination: { total: 0 }, personalization },
    }),
    { status: 200, headers: { "Content-Type": "application/json" } },
  );

const auth = (n: number) =>
  (vi.mocked(fetch).mock.calls[n][1]?.headers as Record<string, string>).Authorization;

describe("allergy/diet filtered lists", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn());
    vi.mocked(refreshSession).mockReset();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    clearSession();
  });

  it("sends no token when signed out", async () => {
    vi.mocked(fetch).mockResolvedValue(page({ applied: false, reason: "not_signed_in" }));
    await listRecipes();
    expect(auth(0)).toBeUndefined();
    expect(refreshSession).not.toHaveBeenCalled();
  });

  it("sends the bearer token and passes `personalized=false` through", async () => {
    setSession({ accessToken: "tok", idToken: null, refreshToken: null, sessionExpiresAt: null });
    vi.mocked(fetch).mockResolvedValue(page({ applied: true, reason: null, hiddenCount: 4 }));
    const res = await listRecipes({ personalized: false });
    expect(auth(0)).toBe("Bearer tok");
    expect(String(vi.mocked(fetch).mock.calls[0][0])).toContain("personalized=false");
    expect(res.personalization?.hiddenCount).toBe(4);
  });

  it("refreshes the token and asks again on invalid_token", async () => {
    setSession({ accessToken: "old", idToken: null, refreshToken: "r", sessionExpiresAt: null });
    vi.mocked(refreshSession).mockImplementation(async () => {
      setSession({ accessToken: "new", idToken: null, refreshToken: "r", sessionExpiresAt: null });
      return true;
    });
    vi.mocked(fetch)
      .mockResolvedValueOnce(page({ applied: false, reason: "invalid_token" }))
      .mockResolvedValueOnce(page({ applied: true, reason: null }));
    const res = await listRecipes();
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(auth(1)).toBe("Bearer new");
    expect(res.personalization?.applied).toBe(true);
  });

  it("fails rather than return unfiltered results when the token can't be fixed", async () => {
    setSession({ accessToken: "old", idToken: null, refreshToken: "r", sessionExpiresAt: null });
    vi.mocked(refreshSession).mockResolvedValue(false);
    vi.mocked(fetch).mockResolvedValue(page({ applied: false, reason: "invalid_token" }));
    const err = await listRecipes().catch((e) => e);
    expect(isApiError(err)).toBe(true);
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});
