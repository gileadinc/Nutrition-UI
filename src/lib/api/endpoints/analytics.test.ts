import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sendEvent } from "./analytics";

describe("sendEvent", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn());
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("posts the event as-is and copes with the empty 202", async () => {
    vi.mocked(fetch).mockResolvedValue(new Response(null, { status: 202 }));

    await sendEvent({ type: "click", visitId: "visit-1", anonymousId: "abc", label: "get_the_app", path: "/" });

    const [url, init] = vi.mocked(fetch).mock.calls[0];
    expect(String(url)).toContain("/api/analytics/events");
    expect(init?.method).toBe("POST");
    expect(init?.keepalive).toBe(true);
    expect(JSON.parse(String(init?.body))).toEqual({
      type: "click",
      visitId: "visit-1",
      anonymousId: "abc",
      label: "get_the_app",
      path: "/",
    });
  });

  it("never throws when the request fails", async () => {
    vi.mocked(fetch).mockRejectedValue(new TypeError("Failed to fetch"));
    await expect(sendEvent({ type: "page_view", visitId: "visit-1", path: "/" })).resolves.toBeUndefined();
  });
});
