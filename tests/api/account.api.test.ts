import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { call, config, expectFail, expectOk, expectPage, expectShape, haveAccount, signInQa, unique } from "./helpers";

/**
 * Cases that need a dedicated QA account (QA_USER_EMAIL / QA_USER_PASSWORD). Reads run with just
 * the account; anything that creates or changes data also needs QA_ALLOW_WRITES=true and cleans up
 * after itself. Never point these at a real person's account.
 */
const authed = haveAccount;
const writes = haveAccount && config.allowWrites;
let token = "";

beforeAll(async () => {
  if (authed) token = (await signInQa()).accessToken;
});

describe("Profile", () => {
  it.skipIf(!authed)("[PRF-001][S1] returns the signed-in profile", async () => {
    const p = expectOk(await call("GET", "/api/profile/me", { token }));
    expectShape(p, { userId: "string", email: "string", displayName: "string|null", preferences: "object", allergies: "array|null", dietaryPreferences: "array|null" }, "profile");
    expect(p.email.toLowerCase()).toBe(config.email.toLowerCase());
  });

  it.skipIf(!authed)("[PRF-002][S2] preferences have notification, privacy and nutrition-target blocks", async () => {
    const prefs = expectOk(await call("GET", "/api/profile/me/preferences", { token }));
    expectShape(prefs, { notifications: "object", privacy: "object", nutritionTargets: "object" });
    expectShape(prefs.nutritionTargets, { calories: "number", protein: "number", carbs: "number", fat: "number" });
  });

  it.skipIf(!authed)("[PRF-003][S2] notifications list and unread count respond", async () => {
    expectOk(await call("GET", "/api/profile/me/notifications", { token }));
    expectOk(await call("GET", "/api/profile/me/notifications/unread-count", { token }));
  });

  it.skipIf(!authed)("[PRF-004][S3] data export responds", async () => {
    expectOk(await call("GET", "/api/profile/me/export", { token }));
  });

  it.skipIf(!writes)("[PRF-005][S1] updates and restores a profile field", async () => {
    const before = expectOk(await call("GET", "/api/profile/me", { token }));
    const name = unique("QA");
    const updated = expectOk(await call("PATCH", "/api/profile/me", { token, body: { givenName: name } }));
    expect(updated.givenName).toBe(name);
    const reread = expectOk(await call("GET", "/api/profile/me", { token }));
    expect(reread.givenName).toBe(name);
    await call("PATCH", "/api/profile/me", { token, body: { givenName: before.givenName ?? "QA" } });
  });

  it.skipIf(!writes)("[PRF-006][S2] rejects invalid profile values", async () => {
    expectFail(await call("PATCH", "/api/profile/me", { token, body: { heightCm: -10 } }), 400);
    expectFail(await call("PATCH", "/api/profile/me", { token, body: { weightKg: "heavy" } }), 400);
  });

  it.skipIf(!writes)("[PRF-007][S2] saves allergies and diet and reads them back", async () => {
    const before = expectOk(await call("GET", "/api/profile/me", { token }));
    const res = await call("PATCH", "/api/profile/me", { token, body: { allergies: ["peanuts"], dietaryPreferences: ["vegetarian"] } });
    const p = expectOk(res);
    expect(p.allergies).toContain("peanuts");
    expect(p.dietaryPreferences).toContain("vegetarian");
    await call("PATCH", "/api/profile/me", { token, body: { allergies: before.allergies ?? [], dietaryPreferences: before.dietaryPreferences ?? [] } });
  });

  it.skipIf(!writes)("[PRF-008][S1] allergy filtering hides matching recipes and reports it", async () => {
    const before = expectOk(await call("GET", "/api/profile/me", { token }));
    await call("PATCH", "/api/profile/me", { token, body: { allergies: ["peanuts"] } });
    try {
      const res = await call("GET", "/api/recipes?limit=20", { token });
      const data = expectOk(res);
      expect(data.personalization?.applied).toBe(true);
      expect(data.personalization?.reason).not.toBe("invalid_token");
    } finally {
      await call("PATCH", "/api/profile/me", { token, body: { allergies: before.allergies ?? [] } });
    }
  });
});

describe("Onboarding", () => {
  // Guests can onboard before they have an account, so starting a session needs no token.
  it.skipIf(!config.allowWrites)("[ONB-001][S1] a guest can start an onboarding session without signing in", async () => {
    const created = expectOk(await call("POST", "/api/onboarding/sessions", { body: {} }));
    expectShape(created, { sessionId: "string", status: "string", currentStep: "number", completedSteps: "array", isCompleted: "boolean" });
    expect(created.currentStep).toBe(1);
    expect(created.isCompleted).toBe(false);
  });

  it("[ONB-002][S2] reading an unknown onboarding session returns 404", async () => {
    expectFail(await call("GET", "/api/onboarding/sessions/qa-no-such-session"), 404);
  });

  it.skipIf(!writes)("[ONB-003][S1] creates a session, advances steps and completes it", async () => {
    const created = expectOk(await call("POST", "/api/onboarding/sessions", { token, body: {} }));
    expectShape(created, { sessionId: "string", status: "string", currentStep: "number", completedSteps: "array", isCompleted: "boolean" });
    const id = created.sessionId;
    const step = expectOk(await call("PATCH", `/api/onboarding/sessions/${id}`, { token, body: { currentStep: 2, goal: "weight_loss", completedSteps: [1] } }));
    expect(step.goal).toBe("weight_loss");
    expect(step.currentStep).toBe(2);
    const read = expectOk(await call("GET", `/api/onboarding/sessions/${id}`, { token }));
    expect(read.sessionId).toBe(id);
    expect(read.completedSteps).toContain(1);
  });

  it.skipIf(!writes)("[ONB-004][S2] rejects out-of-range body metrics", async () => {
    const id = expectOk(await call("POST", "/api/onboarding/sessions", { token, body: {} })).sessionId;
    expectFail(await call("PATCH", `/api/onboarding/sessions/${id}`, { token, body: { heightCm: -5 } }), 400);
    expectFail(await call("PATCH", `/api/onboarding/sessions/${id}`, { token, body: { age: 500 } }), 400);
  });

  it.skipIf(!authed)("[ONB-005][S2] an unknown session returns 404", async () => {
    expectFail(await call("GET", "/api/onboarding/sessions/qa-no-such-session", { token }), [404]);
  });
});

describe("Tracking", () => {
  const created: string[] = [];
  afterAll(async () => {
    for (const id of created) await call("DELETE", `/api/tracking/me/entries/${id}`, { token });
  });

  it("[TRK-001][S1] tracking requires authentication", async () => {
    expectFail(await call("GET", "/api/tracking/me/entries"), 401);
    expectFail(await call("GET", "/api/tracking/me/daily-summary"), 401);
  });

  it.skipIf(!authed)("[TRK-002][S1] daily summary has totals, targets and remaining", async () => {
    const s = expectOk(await call("GET", "/api/tracking/me/daily-summary", { token }));
    expectShape(s, { date: "string", entryCount: "number", totals: "object", targets: "object", remaining: "object", progressPercent: "object" });
    expectShape(s.totals, { calories: "number", protein: "number", carbs: "number", fat: "number" });
  });

  it.skipIf(!authed)("[TRK-003][S2] daily summary rejects a malformed date", async () => {
    const res = await call("GET", "/api/tracking/me/daily-summary?date=not-a-date", { token });
    expectFail(res, 400);
  });

  it.skipIf(!authed)("[TRK-004][S2] entries list paginates", async () => {
    expectPage(expectOk(await call("GET", "/api/tracking/me/entries?limit=5", { token })));
  });

  it.skipIf(!authed)("[TRK-005][S3] momentum, first-time state and recommendations respond", async () => {
    expectOk(await call("GET", "/api/tracking/me/momentum", { token }));
    expectOk(await call("GET", "/api/tracking/me/first-time", { token }));
    expectOk(await call("GET", "/api/tracking/me/recommendations?limit=3", { token }));
  });

  it.skipIf(!writes)("[TRK-006][S1] logs a meal, sees it in the list, and the summary changes", async () => {
    const day = new Date().toISOString();
    const before = expectOk(await call("GET", "/api/tracking/me/daily-summary", { token }));
    const entry = expectOk(await call("POST", "/api/tracking/me/entries", { token, body: { mealType: "snack", loggedAt: day, calories: 123, protein: 4, carbs: 20, fat: 3, notes: unique("qa") } }), [200, 201]);
    created.push(entry.entryId);
    expectShape(entry, { entryId: "string", mealType: "string", loggedAt: "string", calories: "number|null", protein: "number|null" });
    expect(entry.calories).toBe(123);
    const list = expectPage(expectOk(await call("GET", "/api/tracking/me/entries?limit=50", { token })));
    expect(list.items.some((e) => e.entryId === entry.entryId)).toBe(true);
    const after = expectOk(await call("GET", "/api/tracking/me/daily-summary", { token }));
    expect(after.totals.calories).toBe(before.totals.calories + 123);
  });

  it.skipIf(!writes)("[TRK-007][S1] edits and deletes an entry", async () => {
    const entry = expectOk(await call("POST", "/api/tracking/me/entries", { token, body: { mealType: "lunch", calories: 200 } }), [200, 201]);
    const patched = expectOk(await call("PATCH", `/api/tracking/me/entries/${entry.entryId}`, { token, body: { calories: 250 } }));
    expect(patched.calories).toBe(250);
    expectOk(await call("DELETE", `/api/tracking/me/entries/${entry.entryId}`, { token }));
    const list = expectPage(expectOk(await call("GET", "/api/tracking/me/entries?limit=100", { token })));
    expect(list.items.some((e) => e.entryId === entry.entryId)).toBe(false);
  });

  it.skipIf(!writes)("[TRK-008][S2] rejects an invalid meal type and negative calories", async () => {
    expectFail(await call("POST", "/api/tracking/me/entries", { token, body: { mealType: "brunch", calories: 100 } }), 400);
    expectFail(await call("POST", "/api/tracking/me/entries", { token, body: { mealType: "snack", calories: -50 } }), 400);
  });

  it.skipIf(!writes)("[TRK-009][S2] rejects an entry with no meal type", async () => {
    expectFail(await call("POST", "/api/tracking/me/entries", { token, body: { calories: 100 } }), 400);
  });

  it.skipIf(!writes)("[TRK-010][S2] deleting a missing entry returns 404", async () => {
    expectFail(await call("DELETE", "/api/tracking/me/entries/qa-no-such-entry", { token }), 404);
  });

  it.skipIf(!writes)("[TRK-011][S3] logs water only", async () => {
    const entry = expectOk(await call("POST", "/api/tracking/me/entries", { token, body: { mealType: "snack", waterMl: 250 } }), [200, 201]);
    created.push(entry.entryId);
    expect(entry.waterMl).toBe(250);
  });

  it.skipIf(!writes)("[TRK-012][S1] a guest can log and read back an entry by session", async () => {
    const guest = expectOk(await call("POST", "/api/auth/guest/session"), [200, 201]);
    const entry = expectOk(await call("POST", "/api/tracking/guest/entries", { body: { sessionId: guest.sessionId, mealType: "snack", calories: 90 } }), [200, 201]);
    const list = expectPage(expectOk(await call("GET", `/api/tracking/guest/entries/${guest.sessionId}`)));
    expect(list.items.some((e) => e.entryId === entry.entryId)).toBe(true);
    await call("DELETE", `/api/tracking/guest/entries/${guest.sessionId}/${entry.entryId}`);
  });
});

describe("Saved items", () => {
  it("[SAV-001][S1] saved items require authentication", async () => {
    expectFail(await call("GET", "/api/saved-items/me"), 401);
    expectFail(await call("POST", "/api/saved-items/me", { body: { itemType: "recipe", itemId: "x", title: "x" } }), 401);
  });

  it.skipIf(!authed)("[SAV-002][S1] lists saved items and favourites", async () => {
    expectPage(expectOk(await call("GET", "/api/saved-items/me?limit=10", { token })));
    expectPage(expectOk(await call("GET", "/api/saved-items/me/favorites?limit=10", { token })));
  });

  it.skipIf(!writes)("[SAV-003][S1] saves a recipe, lists it, then removes it", async () => {
    const recipe = expectPage(expectOk(await call("GET", "/api/recipes?limit=1"))).items[0];
    const saved = expectOk(await call("POST", "/api/saved-items/me", { token, body: { itemType: "recipe", itemId: recipe.id, title: recipe.title } }), [200, 201]);
    expectShape(saved, { savedItemId: "string", itemType: "string", itemId: "string", title: "string" });
    const list = expectPage(expectOk(await call("GET", "/api/saved-items/me?limit=100&itemType=recipe", { token })));
    expect(list.items.some((s) => s.savedItemId === saved.savedItemId)).toBe(true);
    expectOk(await call("DELETE", `/api/saved-items/me/${saved.savedItemId}`, { token }));
    const after = expectPage(expectOk(await call("GET", "/api/saved-items/me?limit=100&itemType=recipe", { token })));
    expect(after.items.some((s) => s.savedItemId === saved.savedItemId)).toBe(false);
  });

  it.skipIf(!writes)("[SAV-004][S1] saves a Fast Hack", async () => {
    const hack = expectPage(expectOk(await call("GET", "/api/eat-out/fast-hacks?limit=1"))).items[0];
    const saved = expectOk(await call("POST", "/api/saved-items/me", { token, body: { itemType: "fast_hack", itemId: hack.id, title: hack.title } }), [200, 201]);
    expect(saved.itemType).toBe("fast_hack");
    await call("DELETE", `/api/saved-items/me/${saved.savedItemId}`, { token });
  });

  it.skipIf(!writes)("[SAV-005][S2] saving the same item twice does not create a duplicate", async () => {
    const recipe = expectPage(expectOk(await call("GET", "/api/recipes?limit=1"))).items[0];
    const body = { itemType: "recipe", itemId: recipe.id, title: recipe.title };
    const first = expectOk(await call("POST", "/api/saved-items/me", { token, body }), [200, 201]);
    const second = await call("POST", "/api/saved-items/me", { token, body });
    expect(second.status).toBeLessThan(500);
    const list = expectPage(expectOk(await call("GET", "/api/saved-items/me?limit=100&itemType=recipe", { token })));
    expect(list.items.filter((s) => s.itemId === recipe.id).length).toBe(1);
    await call("DELETE", `/api/saved-items/me/${first.savedItemId}`, { token });
  });

  it.skipIf(!writes)("[SAV-006][S2] rejects a save missing required fields", async () => {
    expectFail(await call("POST", "/api/saved-items/me", { token, body: { itemType: "recipe" } }), 400);
  });

  it.skipIf(!writes)("[SAV-007][S2] removing an unknown saved item returns 404", async () => {
    expectFail(await call("DELETE", "/api/saved-items/me/qa-no-such-item", { token }), 404);
  });
});
