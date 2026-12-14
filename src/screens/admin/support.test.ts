import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "@/lib/api/client";
import { getErrorMessage } from "@/lib/api/getErrorMessage";
import { lastFailedRequestId } from "@/lib/api/requestRef";
import { hourly, rangeFor } from "./monitoringData";
import { parseLinks } from "./ReportIssueDialog";

const reply = (body: unknown, status: number, requestId?: string) =>
  new Response(JSON.stringify(body), { status, headers: requestId ? { "X-Request-Id": requestId } : {} });

beforeEach(() => vi.stubGlobal("fetch", vi.fn()));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  window.sessionStorage.clear();
});

describe("request reference", () => {
  it("quotes X-Request-Id in the error and keeps it for a support ticket", async () => {
    vi.mocked(fetch).mockResolvedValue(reply({ success: false, message: "Something went wrong" }, 500, "0193c1e2-ab"));

    const error = await apiClient.get("/api/things").catch((e) => e);

    expect(getErrorMessage(error)).toBe("Something went wrong. Reference: 0193c1e2-ab");
    expect(lastFailedRequestId()).toBe("0193c1e2-ab");
  });

  it("adds it to field errors too, and leaves messages alone without one", async () => {
    const body = { success: false, message: "Invalid", details: { formErrors: ["Title is required."] } };
    vi.mocked(fetch).mockResolvedValueOnce(reply(body, 400, "id-1")).mockResolvedValueOnce(reply(body, 400));

    expect(getErrorMessage(await apiClient.get("/api/a").catch((e) => e))).toBe("Title is required. Reference: id-1");
    expect(getErrorMessage(await apiClient.get("/api/a").catch((e) => e))).toBe("Title is required.");
  });
});

describe("X-App-Version", () => {
  const sentHeaders = () => vi.mocked(fetch).mock.calls.at(-1)?.[1]?.headers as Record<string, string>;

  it("is only sent to our own API once switched on", async () => {
    vi.mocked(fetch).mockImplementation(async () => reply({ success: true, data: {} }, 200));
    vi.stubEnv("NEXT_PUBLIC_APP_VERSION", "1.4.0");

    await apiClient.get("/api/things");
    expect(sentHeaders()["X-App-Version"]).toBeUndefined();

    vi.stubEnv("NEXT_PUBLIC_SEND_APP_VERSION_HEADER", "true");
    await apiClient.get("/api/things");
    expect(sentHeaders()["X-App-Version"]).toBe("1.4.0");

    await apiClient.get("https://elsewhere.example.com/api/things");
    expect(sentHeaders()["X-App-Version"]).toBeUndefined();
  });
});

describe("parseLinks", () => {
  it("takes one web address per line and reports anything else", () => {
    expect(parseLinks(" https://a.test/x.png \n\nhttp://b.test")).toEqual({
      links: ["https://a.test/x.png", "http://b.test"],
      bad: null,
    });
    expect(parseLinks("javascript:alert(1)").bad).toBe("javascript:alert(1)");
  });
});

describe("hourly", () => {
  it("fills quiet hours with zero", () => {
    const { from, to } = rangeFor("24h", Date.parse("2026-12-13T12:30:00.000Z"));
    const points = hourly([{ hour: "2026-12-13T10", requests: 50, clientErrors: 2, serverErrors: 1 }], from, to);

    expect(points).toHaveLength(25);
    expect(points.reduce((n, p) => n + p.requests, 0)).toBe(50);
    expect(points.at(-3)).toEqual({ at: Date.parse("2026-12-13T10:00:00Z"), requests: 50, clientErrors: 2, serverErrors: 1 });
  });
});
