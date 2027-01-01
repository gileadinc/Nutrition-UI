import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/ApiError";
import { recaptchaMessage, siteKeyFor } from "./index";

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_RECAPTCHA_CHECKBOX_SITE_KEY_DEV", "dev-key");
  vi.stubEnv("NEXT_PUBLIC_RECAPTCHA_CHECKBOX_SITE_KEY_STAGING", "staging-key");
  vi.stubEnv("NEXT_PUBLIC_RECAPTCHA_CHECKBOX_SITE_KEY_PROD", "prod-key");
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("siteKeyFor", () => {
  it("picks the key for the environment", () => {
    expect(siteKeyFor("localhost")).toBe("dev-key");
    expect(siteKeyFor("127.0.0.1")).toBe("dev-key");
    expect(siteKeyFor("nutrition-ui-git-dev.vercel.app")).toBe("staging-key");
    expect(siteKeyFor("www.forkthisapp.com")).toBe("prod-key");
  });

  it("has no key for a host whose key isn't configured", () => {
    vi.stubEnv("NEXT_PUBLIC_RECAPTCHA_CHECKBOX_SITE_KEY_PROD", "");
    expect(siteKeyFor("forkthisapp.com")).toBeNull();
  });
});

describe("recaptchaMessage", () => {
  const apiError = (code: string) => new ApiError("x", { kind: "api", status: 400, code });

  it("explains a failed check in plain words", () => {
    expect(recaptchaMessage(apiError("CAPTCHA_UNAVAILABLE"))).toMatch(/try again later/);
    expect(recaptchaMessage(apiError("CAPTCHA_INVALID"))).toMatch(/real person/);
    expect(recaptchaMessage(apiError("SOMETHING_ELSE"))).toBeNull();
  });
});
