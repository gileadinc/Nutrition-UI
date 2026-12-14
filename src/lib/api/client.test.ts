import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "./client";
import { isApiError } from "./ApiError";
import { clearSession, getSession, setSession } from "@/lib/auth/session";

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("apiClient", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns unwrapped data on a successful envelope response", async () => {
    vi.mocked(fetch).mockResolvedValue(jsonResponse({ success: true, data: { id: 1 } }));

    const result = await apiClient.get<{ id: number }>("/things/1");

    expect(result).toEqual({ id: 1 });
  });

  it("sends a JSON body and Content-Type header on POST", async () => {
    vi.mocked(fetch).mockResolvedValue(jsonResponse({ success: true, data: { id: 2 } }));

    await apiClient.post("/things", { name: "New thing" });

    const [, init] = vi.mocked(fetch).mock.calls[0];
    expect(init?.method).toBe("POST");
    expect(init?.body).toBe(JSON.stringify({ name: "New thing" }));
    expect((init?.headers as Record<string, string>)["Content-Type"]).toBe("application/json");
  });

  it("sends no analytics headers unless the flag is on", async () => {
    vi.mocked(fetch).mockResolvedValue(jsonResponse({ success: true, data: {} }));

    await apiClient.get("/things");

    const headers = vi.mocked(fetch).mock.calls[0][1]?.headers as Record<string, string>;
    expect(headers["X-Platform"]).toBeUndefined();
    expect(headers["X-Anonymous-Id"]).toBeUndefined();
  });

  it("sends X-Platform and a stable X-Anonymous-Id when no bearer token is sent", async () => {
    vi.stubEnv("NEXT_PUBLIC_SEND_ANALYTICS_HEADERS", "true");
    vi.mocked(fetch).mockImplementation(async () => jsonResponse({ success: true, data: {} }));

    await apiClient.get("/things");
    await apiClient.get("/things");

    const first = vi.mocked(fetch).mock.calls[0][1]?.headers as Record<string, string>;
    const second = vi.mocked(fetch).mock.calls[1][1]?.headers as Record<string, string>;
    expect(first["X-Platform"]).toBe("web");
    expect(first["X-Anonymous-Id"]).toMatch(/^[0-9a-f-]{36}$/);
    expect(second["X-Anonymous-Id"]).toBe(first["X-Anonymous-Id"]);
    expect(first["X-Guest-Session-Id"]).toBeUndefined();

    window.localStorage.setItem("forkthis.guest.sessionId", "guest-1");
    await apiClient.get("/things");
    const third = vi.mocked(fetch).mock.calls[2][1]?.headers as Record<string, string>;
    expect(third["X-Guest-Session-Id"]).toBe("guest-1");
    window.localStorage.removeItem("forkthis.guest.sessionId");
  });

  it("leaves out X-Anonymous-Id when the request carries a bearer token", async () => {
    vi.stubEnv("NEXT_PUBLIC_SEND_ANALYTICS_HEADERS", "true");
    vi.mocked(fetch).mockResolvedValue(jsonResponse({ success: true, data: {} }));

    await apiClient.get("/things", { headers: { Authorization: "Bearer abc" } });

    const headers = vi.mocked(fetch).mock.calls[0][1]?.headers as Record<string, string>;
    expect(headers["X-Platform"]).toBe("web");
    expect(headers["X-Anonymous-Id"]).toBeUndefined();
    expect(headers.Authorization).toBe("Bearer abc");
  });

  it("throws an ApiError with the envelope's message on a success:false envelope", async () => {
    vi.mocked(fetch).mockResolvedValue(
      jsonResponse({ success: false, error: { code: "NOT_FOUND", message: "Thing not found" } }),
    );

    await expect(apiClient.get("/things/999")).rejects.toMatchObject({
      name: "ApiError",
      message: "Thing not found",
      code: "NOT_FOUND",
    });
  });

  it("reads the backend's flat error shape on a non-2xx response", async () => {
    vi.mocked(fetch).mockResolvedValue(
      jsonResponse({ success: false, message: "Incorrect username or password.", statusCode: 401 }, 401),
    );

    await expect(apiClient.post("/auth/signin", {})).rejects.toMatchObject({
      message: "Incorrect username or password.",
      status: 401,
    });
  });

  it("throws an ApiError on a non-2xx status without an envelope", async () => {
    vi.mocked(fetch).mockResolvedValue(new Response("Internal Server Error", { status: 500 }));

    try {
      await apiClient.get("/things");
      expect.unreachable("expected apiClient.get to throw");
    } catch (error) {
      expect(isApiError(error)).toBe(true);
      if (isApiError(error)) {
        expect(error.status).toBe(500);
        expect(error.kind).toBe("api");
      }
    }
  });

  it("throws a network ApiError when fetch rejects", async () => {
    vi.mocked(fetch).mockRejectedValue(new TypeError("Failed to fetch"));

    try {
      await apiClient.get("/things");
      expect.unreachable("expected apiClient.get to throw");
    } catch (error) {
      expect(isApiError(error)).toBe(true);
      if (isApiError(error)) {
        expect(error.kind).toBe("network");
      }
    }
  });

  it("throws a timeout ApiError when the request is aborted", async () => {
    vi.mocked(fetch).mockImplementation(
      () =>
        new Promise((_, reject) => {
          reject(new DOMException("Aborted", "AbortError"));
        }),
    );

    try {
      await apiClient.get("/things", { timeoutMs: 5 });
      expect.unreachable("expected apiClient.get to throw");
    } catch (error) {
      expect(isApiError(error)).toBe(true);
      if (isApiError(error)) {
        expect(error.kind).toBe("timeout");
      }
    }
  });
});

describe("401 handling: refresh and retry", () => {
  const originalHref = window.location.href;

  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn());
    setSession({
      accessToken: "stale-access",
      idToken: "stale-id",
      refreshToken: "refresh-1",
      email: "person@example.com",
      userId: "user-1",
      expiresIn: 3600,
      sessionExpiresAt: Date.now() + 29 * 24 * 60 * 60 * 1000,
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    clearSession();
    // `handleUnauthorized`'s one-redirect-per-page-load guard only resets on `/signin`;
    // land there so the next test's 401 isn't silently swallowed by a stale guard.
    window.history.replaceState(null, "", "/signin");
  });

  afterAll(() => {
    window.history.replaceState(null, "", originalHref);
  });

  it("refreshes once and retries the original request on a 401", async () => {
    vi.mocked(fetch).mockImplementation(async (_url, init) => {
      const path = String(_url);
      if (path.endsWith("/api/auth/refresh")) {
        return jsonResponse({
          success: true,
          data: {
            accessToken: "fresh-access",
            idToken: "fresh-id",
            refreshToken: "refresh-1",
            expiresIn: 3600,
            sessionExpiresAt: getSession().sessionExpiresAt,
          },
        });
      }
      const auth = (init?.headers as Record<string, string>)?.Authorization;
      if (auth === "Bearer stale-access") {
        return jsonResponse(
          { success: false, message: "Unauthorized", statusCode: 401, details: { code: "TOKEN_EXPIRED" } },
          401,
        );
      }
      return jsonResponse({ success: true, data: { ok: true } });
    });

    const result = await apiClient.get("/things", { headers: { Authorization: "Bearer stale-access" } });

    expect(result).toEqual({ ok: true });
    expect(getSession().accessToken).toBe("fresh-access");
    const retryCall = vi.mocked(fetch).mock.calls.find(
      (c) => (c[1]?.headers as Record<string, string>)?.Authorization === "Bearer fresh-access",
    );
    expect(retryCall).toBeDefined();
  });

  it("retries with the fresh ID token when the original request sent the ID token", async () => {
    vi.mocked(fetch).mockImplementation(async (_url, init) => {
      const path = String(_url);
      if (path.endsWith("/api/auth/refresh")) {
        return jsonResponse({
          success: true,
          data: {
            accessToken: "fresh-access",
            idToken: "fresh-id",
            refreshToken: "refresh-1",
            expiresIn: 3600,
            sessionExpiresAt: getSession().sessionExpiresAt,
          },
        });
      }
      const auth = (init?.headers as Record<string, string>)?.Authorization;
      if (auth === "Bearer stale-id") {
        return jsonResponse({ success: false, message: "Unauthorized", statusCode: 401 }, 401);
      }
      return jsonResponse({ success: true, data: { ok: true } });
    });

    const result = await apiClient.get("/things", { headers: { Authorization: "Bearer stale-id" } });

    expect(result).toEqual({ ok: true });
    const retryCall = vi.mocked(fetch).mock.calls.find(
      (c) => (c[1]?.headers as Record<string, string>)?.Authorization === "Bearer fresh-id",
    );
    expect(retryCall).toBeDefined();
  });

  it("signs out without attempting a refresh on SESSION_EXPIRED", async () => {
    vi.mocked(fetch).mockResolvedValue(
      jsonResponse(
        { success: false, message: "Session expired", statusCode: 401, details: { code: "SESSION_EXPIRED" } },
        401,
      ),
    );

    await expect(
      apiClient.get("/things", { headers: { Authorization: "Bearer stale-access" } }),
    ).rejects.toMatchObject({ status: 401 });

    expect(vi.mocked(fetch).mock.calls.some((c) => String(c[0]).endsWith("/api/auth/refresh"))).toBe(false);
    expect(getSession().accessToken).toBeNull();
  });

  it("signs out when the refresh itself fails", async () => {
    vi.mocked(fetch).mockImplementation(async (_url) => {
      if (String(_url).endsWith("/api/auth/refresh")) {
        return jsonResponse({ success: false, message: "Invalid refresh token", statusCode: 401 }, 401);
      }
      return jsonResponse({ success: false, message: "Unauthorized", statusCode: 401 }, 401);
    });

    await expect(
      apiClient.get("/things", { headers: { Authorization: "Bearer stale-access" } }),
    ).rejects.toMatchObject({ status: 401 });

    expect(getSession().accessToken).toBeNull();
  });

  it("does not attempt a refresh for a 401 without a bearer token", async () => {
    vi.mocked(fetch).mockResolvedValue(
      jsonResponse({ success: false, message: "Incorrect username or password.", statusCode: 401 }, 401),
    );

    await expect(apiClient.post("/api/auth/signin", {})).rejects.toMatchObject({ status: 401 });

    expect(vi.mocked(fetch).mock.calls.some((c) => String(c[0]).endsWith("/api/auth/refresh"))).toBe(false);
  });
});

describe("buildUrl base/path joining", () => {
  const original = process.env.NEXT_PUBLIC_API_BASE_URL;

  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn());
    vi.mocked(fetch).mockResolvedValue(jsonResponse({ success: true, data: null }));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    process.env.NEXT_PUBLIC_API_BASE_URL = original;
  });

  const calledUrl = () => String(vi.mocked(fetch).mock.calls[0][0]);

  it("appends the path when the base has no /api suffix", async () => {
    process.env.NEXT_PUBLIC_API_BASE_URL = "https://example.com/dev";

    await apiClient.post("/api/auth/signin", {});

    expect(calledUrl()).toBe("https://example.com/dev/api/auth/signin");
  });

  it("does not double /api when the base already ends in /api", async () => {
    process.env.NEXT_PUBLIC_API_BASE_URL = "https://example.com/dev/api";

    await apiClient.post("/api/auth/signin", {});

    expect(calledUrl()).toBe("https://example.com/dev/api/auth/signin");
  });

  it("trims trailing slashes on the base", async () => {
    process.env.NEXT_PUBLIC_API_BASE_URL = "https://example.com/dev/api/";

    await apiClient.post("/api/auth/signin", {});

    expect(calledUrl()).toBe("https://example.com/dev/api/auth/signin");
  });

  it("leaves non-/api paths alone when the base ends in /api", async () => {
    process.env.NEXT_PUBLIC_API_BASE_URL = "https://example.com/dev/api";

    await apiClient.get("/health");

    expect(calledUrl()).toBe("https://example.com/dev/api/health");
  });

  it("does not strip an /api path segment that merely starts with api", async () => {
    process.env.NEXT_PUBLIC_API_BASE_URL = "https://example.com/dev/api";

    await apiClient.get("/apiary/1");

    expect(calledUrl()).toBe("https://example.com/dev/api/apiary/1");
  });

  it("passes absolute URLs through untouched", async () => {
    process.env.NEXT_PUBLIC_API_BASE_URL = "https://example.com/dev/api";

    await apiClient.get("https://other.test/api/auth/signin");

    expect(calledUrl()).toBe("https://other.test/api/auth/signin");
  });
});
