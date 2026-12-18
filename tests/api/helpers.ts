/* eslint-disable @typescript-eslint/no-explicit-any -- response bodies are untyped JSON; the tests assert their shape. */
import { expect } from "vitest";

/** Everything the suite needs from the environment. Documented in docs/qa/README.md. */
export const config = {
  /** API root, with or without a trailing /api. */
  baseUrl: (process.env.QA_API_BASE_URL || process.env.NEXT_PUBLIC_API_BASE_URL || "").replace(/\/+$/, "").replace(/\/api$/, ""),
  /** A dedicated QA account. Without it every authenticated case is skipped (and reported as skipped). */
  email: process.env.QA_USER_EMAIL || "",
  password: process.env.QA_USER_PASSWORD || "",
  /** Opt in to cases that create data (guest sessions, onboarding, entries, saved items). */
  allowWrites: process.env.QA_ALLOW_WRITES === "true",
};

export const haveAccount = Boolean(config.email && config.password);

export interface ApiResult {
  status: number;
  ms: number;
  /** Parsed JSON body, or the raw text if it wasn't JSON. */
  body: any;
  contentType: string;
}

export async function call(
  method: "GET" | "POST" | "PATCH" | "PUT" | "DELETE",
  path: string,
  opts: { body?: unknown; token?: string; headers?: Record<string, string> } = {},
): Promise<ApiResult> {
  const headers: Record<string, string> = { Accept: "application/json", ...opts.headers };
  if (opts.body !== undefined) headers["Content-Type"] = "application/json";
  if (opts.token) headers.Authorization = `Bearer ${opts.token}`;
  const started = performance.now();
  const res = await fetch(`${config.baseUrl}${path}`, {
    method,
    headers,
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
    signal: AbortSignal.timeout(25_000),
  });
  const ms = performance.now() - started;
  const text = await res.text();
  let body: unknown = text;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    /* leave as text */
  }
  return { status: res.status, ms, body, contentType: res.headers.get("content-type") ?? "" };
}

/* ------------------------------ validators ------------------------------ */

type Kind = "string" | "number" | "boolean" | "array" | "object";
/** `key` is required; `key?` may be absent; a trailing `|null` allows an explicit null. */
export type Shape = Record<string, Kind | `${Kind}|null`>;

function kindOf(v: unknown): Kind | "null" | "undefined" {
  if (v === null) return "null";
  if (Array.isArray(v)) return "array";
  return typeof v === "undefined" ? "undefined" : (typeof v as Kind);
}

/** Asserts `obj` has the named fields with the named types. Reports every mismatch at once. */
export function expectShape(obj: unknown, shape: Shape, label = "object") {
  expect(kindOf(obj), `${label} should be an object`).toBe("object");
  const problems: string[] = [];
  for (const [rawKey, rawKind] of Object.entries(shape)) {
    const optional = rawKey.endsWith("?");
    const key = optional ? rawKey.slice(0, -1) : rawKey;
    const nullable = rawKind.endsWith("|null");
    const kind = rawKind.replace("|null", "") as Kind;
    const value = (obj as Record<string, unknown>)[key];
    const actual = kindOf(value);
    if (actual === "undefined") {
      if (!optional) problems.push(`${key}: missing`);
    } else if (actual === "null") {
      if (!nullable && !optional) problems.push(`${key}: null (expected ${kind})`);
    } else if (actual !== kind) {
      problems.push(`${key}: ${actual} (expected ${kind})`);
    }
  }
  expect(problems, `${label} schema problems`).toEqual([]);
}

/** `{ success: true, message, data }` with the expected status. Returns `data`. */
export function expectOk(res: ApiResult, status: number | number[] = 200) {
  const allowed = Array.isArray(status) ? status : [status];
  expect(allowed, `status ${res.status} (body: ${JSON.stringify(res.body).slice(0, 200)})`).toContain(res.status);
  expect(res.contentType).toMatch(/json/);
  expect(res.body.success).toBe(true);
  expect(res.body).toHaveProperty("data");
  return res.body.data;
}

/** `{ success: false, message, statusCode }` with a status in `statuses`. */
export function expectFail(res: ApiResult, statuses: number | number[]) {
  const allowed = Array.isArray(statuses) ? statuses : [statuses];
  expect(allowed, `status ${res.status} (body: ${JSON.stringify(res.body).slice(0, 200)})`).toContain(res.status);
  expect(res.body.success).toBe(false);
  expect(typeof res.body.message).toBe("string");
  expect(res.body.message.length).toBeGreaterThan(0);
  return res.body as { success: false; message: string; statusCode?: number; details?: { fieldErrors?: Record<string, string[]> } };
}

export const PAGINATION: Shape = { page: "number", limit: "number", total: "number", totalPages: "number", hasNextPage: "boolean" };

export function expectPage(data: any) {
  expectShape(data, { items: "array", pagination: "object" }, "page");
  expectShape(data.pagination, PAGINATION, "pagination");
  return data as { items: any[]; pagination: { page: number; limit: number; total: number; totalPages: number; hasNextPage: boolean } };
}

/* ------------------------------ session ------------------------------ */

let cached: { accessToken: string; refreshToken: string | null; userId: string | null } | null = null;

/** Signs the QA account in once per run. */
export async function signInQa() {
  if (cached) return cached;
  const res = await call("POST", "/api/auth/signin", { body: { email: config.email, password: config.password } });
  const data = expectOk(res);
  expect(typeof data.accessToken).toBe("string");
  cached = { accessToken: data.accessToken, refreshToken: data.refreshToken ?? null, userId: data.userId ?? null };
  return cached;
}

export const unique = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
