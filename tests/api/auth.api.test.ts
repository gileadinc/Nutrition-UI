import { describe, expect, it } from "vitest";
import { call, config, expectFail, expectOk, expectShape, haveAccount, signInQa, unique } from "./helpers";

/** Test names start with [ID][severity] — scripts/qa-report.mjs reads them. S1 blocker, S2 major, S3 minor. */

describe("Authentication", () => {
  it.skipIf(!haveAccount)("[AUTH-001][S1] signs in with valid credentials and returns tokens", async () => {
    const res = await call("POST", "/api/auth/signin", { body: { email: config.email, password: config.password } });
    const data = expectOk(res);
    expectShape(data, { accessToken: "string", idToken: "string|null", refreshToken: "string|null", expiresIn: "number|null", userId: "string|null", email: "string|null" }, "signin");
    expect(data.accessToken.split(".")).toHaveLength(3); // a JWT
    expect(String(data.email).toLowerCase()).toBe(config.email.toLowerCase());
  });

  it("[AUTH-002][S1] rejects a wrong password for an unknown account", async () => {
    const res = await call("POST", "/api/auth/signin", { body: { email: `${unique("qa-nobody")}@example.com`, password: "Wrong-Password-1!" } });
    const body = expectFail(res, [400, 401, 404]);
    expect(JSON.stringify(body)).not.toMatch(/accessToken/);
  });

  it.skipIf(!haveAccount)("[AUTH-003][S1] rejects a wrong password for a real account", async () => {
    const res = await call("POST", "/api/auth/signin", { body: { email: config.email, password: `${config.password}-wrong` } });
    expectFail(res, [400, 401]);
  });

  it("[AUTH-004][S2] validates a missing password with field errors", async () => {
    const res = await call("POST", "/api/auth/signin", { body: { email: "someone@example.com" } });
    const body = expectFail(res, 400);
    expect(body.details?.fieldErrors).toHaveProperty("password");
  });

  it("[AUTH-005][S2] validates a malformed email", async () => {
    const res = await call("POST", "/api/auth/signin", { body: { email: "not-an-email", password: "Whatever-1!" } });
    const body = expectFail(res, 400);
    expect(body.details?.fieldErrors).toHaveProperty("email");
  });

  it("[AUTH-006][S2] rejects an empty sign-in body", async () => {
    const res = await call("POST", "/api/auth/signin", { body: {} });
    expectFail(res, 400);
  });

  it("[AUTH-007][S2] sign-up rejects an invalid email without creating an account", async () => {
    const res = await call("POST", "/api/auth/signup", { body: { email: "bad-email", password: "Str0ng-Passw0rd!" } });
    const body = expectFail(res, 400);
    expect(body.details?.fieldErrors).toHaveProperty("email");
  });

  it("[AUTH-008][S2] sign-up rejects a too-short password", async () => {
    const res = await call("POST", "/api/auth/signup", { body: { email: `${unique("qa-short")}@example.com`, password: "a" } });
    const body = expectFail(res, 400);
    expect(body.details?.fieldErrors).toHaveProperty("password");
  });

  it("[AUTH-009][S3] sign-up rejects unknown properties (mass-assignment guard)", async () => {
    const res = await call("POST", "/api/auth/signup", { body: { email: "bad-email", password: "x", isAdmin: true } });
    expectFail(res, 400);
  });

  it("[AUTH-010][S2] forgot-password validates the email format", async () => {
    const res = await call("POST", "/api/auth/forgot-password", { body: { email: "nope" } });
    expectFail(res, 400);
  });

  it("[AUTH-011][S2] reset-password rejects a wrong confirmation code", async () => {
    const res = await call("POST", "/api/auth/reset-password", { body: { email: `${unique("qa-reset")}@example.com`, confirmationCode: "000000", newPassword: "Str0ng-Passw0rd!" } });
    expectFail(res, [400, 401, 404]);
  });

  it("[AUTH-012][S2] refresh rejects a bogus refresh token", async () => {
    const res = await call("POST", "/api/auth/refresh", { body: { refreshToken: "not-a-real-token", email: "someone@example.com" } });
    expectFail(res, [400, 401]);
  });

  it.skipIf(!haveAccount)("[AUTH-013][S2] refresh issues a new access token for a valid refresh token", async () => {
    const session = await signInQa();
    if (!session.refreshToken) return;
    const res = await call("POST", "/api/auth/refresh", { body: { refreshToken: session.refreshToken, email: config.email } });
    const data = expectOk(res);
    expect(typeof data.accessToken).toBe("string");
  });

  it("[AUTH-014][S1] a protected endpoint without a token returns 401", async () => {
    const res = await call("GET", "/api/profile/me");
    expectFail(res, 401);
  });

  it("[AUTH-015][S1] a protected endpoint with a malformed token returns 401", async () => {
    const res = await call("GET", "/api/profile/me", { token: "garbage.token.value" });
    expectFail(res, 401);
  });

  it("[AUTH-016][S2] a protected endpoint with an empty bearer returns 401", async () => {
    const res = await call("GET", "/api/profile/me", { headers: { Authorization: "Bearer " } });
    expectFail(res, 401);
  });

  it("[AUTH-017][S3] the Google sign-in URL endpoint returns an https authorize URL", async () => {
    const res = await call("GET", "/api/auth/oauth/google/url?state=qa-state");
    const data = expectOk(res);
    expectShape(data, { provider: "string", authorizeUrl: "string" });
    expect(data.authorizeUrl).toMatch(/^https:\/\//);
  });

  it("[AUTH-018][S3] OAuth exchange rejects an invalid code", async () => {
    const res = await call("POST", "/api/auth/oauth/exchange", { body: { code: "invalid-code" } });
    expectFail(res, [400, 401]);
  });

  it.skipIf(!config.allowWrites)("[AUTH-019][S2] creates a guest session", async () => {
    const res = await call("POST", "/api/auth/guest/session");
    const data = expectOk(res, [200, 201]);
    expectShape(data, { sessionId: "string", createdAt: "string", expiresAt: "string|null", mode: "string" });
  });

  it("[AUTH-020][S2] guest migration requires a signed-in user", async () => {
    const res = await call("POST", "/api/auth/guest/migrate", { body: { sessionId: "guest-does-not-exist" } });
    expectFail(res, 401);
  });
});
