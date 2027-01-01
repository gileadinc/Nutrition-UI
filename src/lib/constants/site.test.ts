import { afterEach, describe, expect, it, vi } from "vitest";

async function siteUrl(nodeEnv: string, configured: string) {
  vi.resetModules();
  vi.stubEnv("NODE_ENV", nodeEnv);
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", configured);
  return (await import("./site")).SITE_URL;
}

describe("SITE_URL", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("uses the public domain in production when nothing usable is configured", async () => {
    for (const configured of ["", "http://localhost:3000", "http://127.0.0.1:3000/"]) {
      expect(await siteUrl("production", configured)).toBe("https://www.forkthisapp.com");
    }
  });

  it("honours a configured origin, without its trailing slash", async () => {
    expect(await siteUrl("production", "https://staging.example.com/")).toBe("https://staging.example.com");
  });

  it("stays on localhost in development", async () => {
    expect(await siteUrl("development", "")).toBe("http://localhost:3000");
  });
});
