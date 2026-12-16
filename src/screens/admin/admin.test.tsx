import { afterEach, describe, expect, it, vi } from "vitest";
import { isAdmin } from "@/lib/auth/claims";
import type { AuthSession } from "@/lib/auth/session";
import { macroCheck, requirements } from "./checks";
import { buildPayload, contentType, toFormValues } from "./contentTypes";
import { DEFAULT_SETTINGS } from "./settingsStore";

const api = vi.hoisted(() => ({
  list: vi.fn(),
  get: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  remove: vi.fn(),
  publish: vi.fn(),
}));
vi.mock("@/lib/api/endpoints/admin", () => api);
vi.mock("next/navigation", () => ({
  usePathname: () => "/admin/images",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  useParams: () => ({}),
}));

afterEach(() => vi.resetAllMocks());

const recipes = contentType("recipes");

function sessionWith(claims: object): AuthSession {
  return {
    accessToken: "a",
    idToken: `h.${btoa(JSON.stringify(claims))}.s`,
    refreshToken: null,
    email: null,
    userId: null,
    expiresAt: null,
    sessionExpiresAt: null,
  };
}

describe("isAdmin", () => {
  it("requires the Cognito admin group", () => {
    expect(isAdmin(sessionWith({ "cognito:groups": ["admin"] }))).toBe(true);
    expect(isAdmin(sessionWith({ "cognito:groups": ["users"] }))).toBe(false);
    expect(isAdmin(sessionWith({}))).toBe(false);
  });
});

describe("buildPayload", () => {
  const item = { id: "1", title: "Soup", description: "Warm", calories: 200, steps: ["Boil"] };

  it("sends only changed fields when editing", () => {
    const initial = toFormValues(recipes, item);
    const values = { ...initial, calories: "250", steps: "Chop\n\nBoil" };
    expect(buildPayload(recipes, values, initial)).toEqual({
      payload: { calories: 250, steps: ["Chop", "Boil"] },
      error: null,
    });
  });

  it("rejects missing required fields and bad numbers", () => {
    const blank = toFormValues(recipes, null);
    expect(buildPayload(recipes, blank, null).error).toBe("Title is required.");
    const bad = { ...blank, title: "A", description: "B", calories: "lots" };
    expect(buildPayload(recipes, bad, null).error).toBe("Calories must be a number.");
  });
});

describe("requirements", () => {
  const blank = toFormValues(recipes, null);

  it("lists settings rules plus the fields a recipe always needs", () => {
    const missing = requirements("recipes", blank, DEFAULT_SETTINGS).filter((r) => !r.met).map((r) => r.id);
    expect(missing).toEqual(["title", "description", "image", "calories", "time", "ingredient", "step"]);
  });

  it("follows the publishing rules and counts a placeholder image", () => {
    const settings = { ...DEFAULT_SETTINGS, rules: { ...DEFAULT_SETTINGS.rules, description: false } };
    const ids = requirements("recipes", blank, settings, true).filter((r) => !r.met).map((r) => r.id);
    expect(ids).not.toContain("description");
    expect(ids).not.toContain("image");
  });

  it("is met once the fields are filled", () => {
    const values = {
      ...blank,
      title: "Soup",
      description: "Warm",
      imageUrl: "https://x/y.jpg",
      calories: "300",
      prepTimeMinutes: "20",
      ingredients: "lentils",
      steps: "simmer",
    };
    expect(requirements("recipes", values, DEFAULT_SETTINGS).every((r) => r.met)).toBe(true);
  });

  it("ignores publishing rules for restaurants", () => {
    const r = requirements("restaurants", toFormValues(contentType("restaurants"), null), DEFAULT_SETTINGS);
    expect(r.map((x) => x.id)).toEqual(["name"]);
  });
});

describe("macroCheck", () => {
  it("flags calories that disagree with the macros by more than 15%", () => {
    expect(macroCheck({ calories: 408, protein: 23, carbs: 86, fat: 11 })).toEqual({ implied: 535, off: true });
    expect(macroCheck({ calories: 520, protein: 23, carbs: 86, fat: 11 })?.off).toBe(false);
  });

  it("returns null when a value is missing", () => {
    expect(macroCheck({ calories: 400, protein: 20 })).toBeNull();
  });
});
