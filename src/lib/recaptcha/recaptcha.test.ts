import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { siteKeyFor } from "./index";

const KEYS = { dev: "dev-key", staging: "staging-key", prod: "prod-key" };

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_RECAPTCHA_SITE_KEY_DEV", KEYS.dev);
  vi.stubEnv("NEXT_PUBLIC_RECAPTCHA_SITE_KEY_STAGING", KEYS.staging);
  vi.stubEnv("NEXT_PUBLIC_RECAPTCHA_SITE_KEY_PROD", KEYS.prod);
  vi.stubEnv("NEXT_PUBLIC_RECAPTCHA_SITE_KEY", "");
});

/** The module remembers that Google's script loaded, so each test gets a fresh copy (and its own ApiError class). */
async function fresh() {
  vi.resetModules();
  const recaptcha = await import("./index");
  const { ApiError } = await import("@/lib/api/ApiError");
  const apiError = (code: string, status = 400) => new ApiError("x", { kind: "api", status, code });
  return { ...recaptcha, apiError };
}

afterEach(() => {
  vi.unstubAllEnvs();
  delete (window as { grecaptcha?: unknown }).grecaptcha;
  vi.restoreAllMocks();
});

describe("siteKeyFor", () => {
  it("picks the key for the environment", () => {
    expect(siteKeyFor("localhost")).toBe(KEYS.dev);
    expect(siteKeyFor("127.0.0.1")).toBe(KEYS.dev);
    expect(siteKeyFor("nutrition-ui-git-dev.vercel.app")).toBe(KEYS.staging);
    for (const host of [
      "forkthisapp.com",
      "www.forkthisapp.com",
      "forkthisapp.app",
      "forkthisapp.org",
      "forkthisapp.co",
    ]) {
      expect(siteKeyFor(host)).toBe(KEYS.prod);
    }
  });

  it("has no key for a host whose key isn't configured", () => {
    vi.stubEnv("NEXT_PUBLIC_RECAPTCHA_SITE_KEY_PROD", "");
    expect(siteKeyFor("forkthisapp.com")).toBeNull();
  });

  it("lets NEXT_PUBLIC_RECAPTCHA_SITE_KEY override the per-host keys", () => {
    vi.stubEnv("NEXT_PUBLIC_RECAPTCHA_SITE_KEY", "override-key");
    expect(siteKeyFor("localhost")).toBe("override-key");
    expect(siteKeyFor("forkthisapp.com")).toBe("override-key");
  });
});

describe("withRecaptcha", () => {
  // A stand-in for Google's script: numbered tokens, so each attempt is visibly a fresh one.
  function stubGrecaptcha() {
    let n = 0;
    const execute = vi.fn(async () => `token-${++n}`);
    (window as { grecaptcha?: unknown }).grecaptcha = { ready: (cb: () => void) => cb(), execute };
    // load() waits for the script's onload; this stub makes appended scripts "load" at once.
    vi.spyOn(document.head, "appendChild").mockImplementation((node) => {
      queueMicrotask(() => (node as HTMLScriptElement).onload?.(new Event("load")));
      return node;
    });
    return execute;
  }

  it("sends a token for the action", async () => {
    const { withRecaptcha } = await fresh();
    const execute = stubGrecaptcha();
    const send = vi.fn().mockResolvedValue("ok");
    await expect(withRecaptcha("signin", send)).resolves.toBe("ok");
    expect(send).toHaveBeenCalledWith("token-1");
    expect(execute).toHaveBeenCalledWith(KEYS.dev, { action: "signin" });
  });

  it("sends without a token, and doesn't load Google, when no key is configured", async () => {
    vi.stubEnv("NEXT_PUBLIC_RECAPTCHA_SITE_KEY_DEV", "");
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const { withRecaptcha } = await fresh();
    const append = vi.spyOn(document.head, "appendChild");
    const send = vi.fn().mockResolvedValue("ok");
    await expect(withRecaptcha("signin", send)).resolves.toBe("ok");
    expect(send).toHaveBeenCalledWith(undefined);
    expect(append).not.toHaveBeenCalled();
  });

  it("retries once with a new token when the token was invalid", async () => {
    const { withRecaptcha, apiError } = await fresh();
    stubGrecaptcha();
    const send = vi
      .fn()
      .mockRejectedValueOnce(apiError("CAPTCHA_INVALID"))
      .mockResolvedValueOnce("ok");
    await expect(withRecaptcha("signin", send)).resolves.toBe("ok");
    expect(send.mock.calls.map((c) => c[0])).toEqual(["token-1", "token-2"]);
  });

  it("gives up after one retry", async () => {
    const { withRecaptcha, apiError } = await fresh();
    stubGrecaptcha();
    const send = vi.fn().mockRejectedValue(apiError("CAPTCHA_EXPIRED"));
    await expect(withRecaptcha("signin", send)).rejects.toMatchObject({ code: "CAPTCHA_EXPIRED" });
    expect(send).toHaveBeenCalledTimes(2);
  });

  it("does not retry other errors, such as a wrong password", async () => {
    const { withRecaptcha, apiError } = await fresh();
    stubGrecaptcha();
    const send = vi.fn().mockRejectedValue(apiError("UNAUTHORIZED", 401));
    await expect(withRecaptcha("signin", send)).rejects.toMatchObject({ status: 401 });
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("does not retry CAPTCHA_UNAVAILABLE", async () => {
    const { withRecaptcha, apiError } = await fresh();
    stubGrecaptcha();
    const send = vi.fn().mockRejectedValue(apiError("CAPTCHA_UNAVAILABLE", 503));
    await expect(withRecaptcha("signin", send)).rejects.toMatchObject({
      code: "CAPTCHA_UNAVAILABLE",
    });
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("sends without a token when the script can't load", async () => {
    const { withRecaptcha } = await fresh();
    vi.spyOn(document.head, "appendChild").mockImplementation((node) => {
      queueMicrotask(() => (node as HTMLScriptElement).onerror?.(new Event("error")));
      return node;
    });
    const send = vi.fn().mockResolvedValue("ok");
    await expect(withRecaptcha("signin", send)).resolves.toBe("ok");
    expect(send).toHaveBeenCalledWith(undefined);
  });
});

describe("messages", () => {
  it("explains a failed check in plain words", async () => {
    const { recaptchaMessage, apiError } = await fresh();
    const { getErrorMessage } = await import("@/lib/api/getErrorMessage");
    expect(recaptchaMessage(apiError("CAPTCHA_UNAVAILABLE", 503))).toMatch(/try again later/);
    expect(getErrorMessage(apiError("CAPTCHA_INVALID"))).toMatch(/real person/);
    expect(recaptchaMessage(apiError("SOMETHING_ELSE"))).toBeNull();
  });
});
