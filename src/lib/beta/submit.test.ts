import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BetaSignupError, submitBetaSignup } from "./submit";

const DATA = {
  firstName: " Ada ",
  lastName: "Lovelace",
  email: "ada@x.com",
  phone: "+1555",
  source: "friend",
};
const URL = "https://creva.test/form";
const ok = () => new Response("{}", { status: 200 });

afterEach(() => vi.unstubAllGlobals());

describe("submitBetaSignup", () => {
  it("posts to Creva with its field names", async () => {
    const fetchMock = vi.fn().mockResolvedValue(ok());
    vi.stubGlobal("fetch", fetchMock);
    await submitBetaSignup(DATA, URL);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(URL);
    expect(JSON.parse(init.body)).toEqual({
      firstname: "Ada",
      lastname: "Lovelace",
      emailaddress: "ada@x.com",
      phonenumber: "+1555",
      howdidyouhearaboutus: "ForkThis beta — friend",
      source: "ForkThis",
    });
  });

  it("always sends a non-empty how-did-you-hear value (Creva requires it)", async () => {
    const fetchMock = vi.fn().mockResolvedValue(ok());
    vi.stubGlobal("fetch", fetchMock);
    await submitBetaSignup({ ...DATA, source: "" }, URL);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).howdidyouhearaboutus).toBe("ForkThis beta");
  });

  it("reports a rejected request", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("{}", { status: 400 })));
    await expect(submitBetaSignup(DATA, URL)).rejects.toBeInstanceOf(BetaSignupError);
  });

  it("gives up when no reply arrives", async () => {
    vi.useFakeTimers();
    vi.stubGlobal(
      "fetch",
      vi.fn(
        (_url, init: RequestInit) =>
          new Promise((_, reject) =>
            init.signal?.addEventListener("abort", () => reject(new Error())),
          ),
      ),
    );
    const result = expect(submitBetaSignup(DATA, URL)).rejects.toThrow(/took too long/);
    await vi.advanceTimersByTimeAsync(30_000);
    await result;
    vi.useRealTimers();
  });

  it("reports a network/CORS failure", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("cors")));
    await expect(submitBetaSignup(DATA, URL)).rejects.toThrow(/reach the server/);
  });
});

// Skipped while reCAPTCHA is off in submit.ts.
describe.skip("submitBetaSignup with reCAPTCHA", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_RECAPTCHA_SITE_KEY_DEV", "dev-key");
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    delete (window as { grecaptcha?: unknown }).grecaptcha;
  });

  function stubGoogle() {
    let n = 0;
    (window as { grecaptcha?: unknown }).grecaptcha = {
      ready: (cb: () => void) => cb(),
      execute: async () => `token-${++n}`,
    };
    vi.spyOn(document.head, "appendChild").mockImplementation((node) => {
      queueMicrotask(() => (node as HTMLScriptElement).onload?.(new Event("load")));
      return node;
    });
  }
  const bodies = (fetchMock: ReturnType<typeof vi.fn>) =>
    fetchMock.mock.calls.map((c) => JSON.parse(c[1].body));

  it("sends a token, and a new one on retry", async () => {
    stubGoogle();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ code: "CAPTCHA_EXPIRED" }), { status: 400 }),
      )
      .mockResolvedValueOnce(ok());
    vi.stubGlobal("fetch", fetchMock);
    await submitBetaSignup(DATA, URL);
    const [first, second] = bodies(fetchMock).map((b) => b.recaptchaToken);
    expect(first).toEqual(expect.stringMatching(/^token-/));
    expect(second).toEqual(expect.stringMatching(/^token-/));
    expect(second).not.toBe(first);
  });

  it("sends without a token when no site key is configured", async () => {
    vi.stubEnv("NEXT_PUBLIC_RECAPTCHA_SITE_KEY_DEV", "");
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const fetchMock = vi.fn().mockResolvedValue(ok());
    vi.stubGlobal("fetch", fetchMock);
    await submitBetaSignup(DATA, URL);
    expect(bodies(fetchMock)[0].recaptchaToken).toBeUndefined();
  });

  it("tells the person to try later when verification is unavailable", async () => {
    stubGoogle();
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          new Response(JSON.stringify({ code: "CAPTCHA_UNAVAILABLE" }), { status: 503 }),
        ),
    );
    await expect(submitBetaSignup(DATA, URL)).rejects.toThrow(/try again later/);
  });
});
