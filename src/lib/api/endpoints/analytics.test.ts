import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { recordVisit } from "./analytics";

describe("recordVisit", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn());
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("posts a visit with source, referrer and anonymous id, and copes with the empty 202", async () => {
    vi.mocked(fetch).mockResolvedValue(new Response(null, { status: 202 }));

    await recordVisit({ source: "instagram", referrer: "https://www.google.com/", anonymousId: "abc" });

    const [url, init] = vi.mocked(fetch).mock.calls[0];
    expect(String(url)).toContain("/api/analytics/events");
    expect(init?.method).toBe("POST");
    expect(JSON.parse(String(init?.body))).toEqual({
      type: "visit",
      platform: "web",
      source: "instagram",
      referrer: "https://www.google.com/",
      anonymousId: "abc",
    });
  });

  it("never throws when the request fails", async () => {
    vi.mocked(fetch).mockRejectedValue(new TypeError("Failed to fetch"));
    await expect(recordVisit({ anonymousId: "abc" })).resolves.toBeUndefined();
  });
});
