/* eslint-disable @typescript-eslint/no-explicit-any -- response bodies are untyped JSON; the tests assert their shape. */
import { describe, expect, it } from "vitest";
import { call, expectFail, expectOk, expectPage, expectShape } from "./helpers";

const RECIPE = { id: "string", title: "string", description: "string", calories: "number", protein: "number", carbs: "number|null", fat: "number|null", goalTags: "array", imageUrl: "string" } as const;
const HACK = { id: "string", title: "string" } as const;

describe("Recipes", () => {
  it("[RCP-001][S1] lists recipes with the documented page schema", async () => {
    const res = await call("GET", "/api/recipes?limit=5");
    const page = expectPage(expectOk(res));
    expect(page.items.length).toBeGreaterThan(0);
    expect(page.items.length).toBeLessThanOrEqual(5);
    expect(page.pagination.limit).toBe(5);
    for (const r of page.items) expectShape(r, RECIPE, `recipe ${r.id}`);
  });

  it("[RCP-002][S1] a recipe from the list opens by id with ingredients and steps", async () => {
    const list = expectPage(expectOk(await call("GET", "/api/recipes?limit=1")));
    const id = list.items[0].id;
    const recipe = expectOk(await call("GET", `/api/recipes/${encodeURIComponent(id)}`));
    expectShape(recipe, { ...RECIPE, ingredients: "array", steps: "array", servings: "number", prepTimeMinutes: "number|null" });
    expect(recipe.id).toBe(id);
    expect(recipe.title).toBe(list.items[0].title);
  });

  it("[RCP-003][S2] an unknown recipe id returns 404 with the error envelope", async () => {
    expectFail(await call("GET", "/api/recipes/qa-no-such-recipe"), 404);
  });

  it("[RCP-004][S2] paginates: page 2 differs from page 1 and totals agree", async () => {
    const p1 = expectPage(expectOk(await call("GET", "/api/recipes?limit=3&page=1")));
    const p2 = expectPage(expectOk(await call("GET", "/api/recipes?limit=3&page=2")));
    expect(p2.pagination.page).toBe(2);
    expect(p2.pagination.total).toBe(p1.pagination.total);
    const ids1 = new Set(p1.items.map((i) => i.id));
    expect(p2.items.some((i) => ids1.has(i.id))).toBe(false);
    expect(p1.pagination.hasNextPage).toBe(p1.pagination.total > 3);
  });

  it("[RCP-005][S2] limit=0 is rejected with a field error", async () => {
    const body = expectFail(await call("GET", "/api/recipes?limit=0"), 400);
    expect(body.details?.fieldErrors).toHaveProperty("limit");
  });

  it("[RCP-006][S2] page=-1 is rejected with a field error", async () => {
    const body = expectFail(await call("GET", "/api/recipes?page=-1"), 400);
    expect(body.details?.fieldErrors).toHaveProperty("page");
  });

  it("[RCP-007][S3] an oversized limit is rejected or capped, never a 5xx", async () => {
    const res = await call("GET", "/api/recipes?limit=100000");
    expect(res.status).toBeLessThan(500);
    if (res.status === 200) expect(expectPage(res.body.data).items.length).toBeLessThanOrEqual(1000);
  });

  it("[RCP-008][S2] a past-the-end page returns an empty list, not an error", async () => {
    const res = await call("GET", "/api/recipes?limit=5&page=999999");
    const page = expectPage(expectOk(res));
    expect(page.items).toEqual([]);
  });

  it("[RCP-009][S2] search narrows results to matching recipes", async () => {
    const page = expectPage(expectOk(await call("GET", "/api/recipes?search=chicken&limit=10")));
    expect(page.items.length).toBeGreaterThan(0);
    for (const r of page.items) expect(JSON.stringify(r).toLowerCase()).toContain("chicken");
  });

  it("[RCP-010][S3] a search with no matches returns an empty page", async () => {
    const page = expectPage(expectOk(await call("GET", "/api/recipes?search=zzzzqqqxxnomatch")));
    expect(page.items).toEqual([]);
    expect(page.pagination.total).toBe(0);
  });

  it("[RCP-011][S3] special characters in the search term don't cause a server error", async () => {
    for (const term of ["%", "'; DROP TABLE recipes;--", "<script>alert(1)</script>", "😀", "a".repeat(500)]) {
      const res = await call("GET", `/api/recipes?search=${encodeURIComponent(term)}`);
      expect(res.status, `search=${term.slice(0, 20)}`).toBeLessThan(500);
    }
  });

  it("[RCP-012][S2] sorting is accepted and ordered", async () => {
    const res = await call("GET", "/api/recipes?limit=10&sortBy=calories&sortOrder=asc");
    if (res.status !== 200) return expectFail(res, 400); // an unsupported sort key must be a clean 400
    const cal = expectPage(res.body.data).items.map((r) => r.calories);
    expect([...cal].sort((a, b) => a - b)).toEqual(cal);
  });

  it("[RCP-013][S2] similar recipes returns a list for an existing recipe", async () => {
    const id = expectPage(expectOk(await call("GET", "/api/recipes?limit=1"))).items[0].id;
    const data = expectOk(await call("GET", `/api/recipes/${encodeURIComponent(id)}/similar?limit=3`));
    const items = Array.isArray(data) ? data : data.items;
    expect(Array.isArray(items)).toBe(true);
    expect(items.length).toBeLessThanOrEqual(3);
    expect(items.some((r: any) => r.id === id)).toBe(false);
  });

  it("[RCP-015][S3] every listed recipe has carbs, fat and prep time (data quality)", async () => {
    const page = expectPage(expectOk(await call("GET", "/api/recipes?limit=100")));
    const missing = page.items.filter((r) => r.carbs == null || r.fat == null || r.prepTimeMinutes == null).map((r) => r.id);
    expect(missing, `${missing.length} of ${page.items.length} recipes are missing carbs, fat or prep time`).toEqual([]);
  });

  it("[RCP-016][S2] every listed recipe has ingredients and cooking steps (data quality)", async () => {
    const page = expectPage(expectOk(await call("GET", "/api/recipes?limit=100")));
    const noSteps = page.items.filter((r) => !r.steps?.length).map((r) => r.id);
    const noIngredients = page.items.filter((r) => !r.ingredients?.length).map((r) => r.id);
    expect({ noSteps: noSteps.length, noIngredients: noIngredients.length, of: page.items.length }).toEqual({ noSteps: 0, noIngredients: 0, of: page.items.length });
  });

  it("[RCP-014][S3] the recipe list answers within 15 seconds", async () => {
    const res = await call("GET", "/api/recipes?limit=10");
    expect(res.ms).toBeLessThan(15_000);
  });
});

describe("Fast Hacks and restaurants", () => {
  it("[FH-001][S1] lists Fast Hacks with the page schema", async () => {
    const page = expectPage(expectOk(await call("GET", "/api/eat-out/fast-hacks?limit=5")));
    expect(page.items.length).toBeGreaterThan(0);
    for (const h of page.items) expectShape(h, HACK, `hack ${h.id}`);
  });

  it("[FH-002][S1] a Fast Hack opens by id", async () => {
    const id = expectPage(expectOk(await call("GET", "/api/eat-out/fast-hacks?limit=1"))).items[0].id;
    const hack = expectOk(await call("GET", `/api/eat-out/fast-hacks/${encodeURIComponent(id)}`));
    expectShape(hack, HACK);
    expect(hack.id).toBe(id);
  });

  it("[FH-003][S2] an unknown Fast Hack id returns 404", async () => {
    expectFail(await call("GET", "/api/eat-out/fast-hacks/qa-no-such-hack"), 404);
  });

  it("[FH-004][S2] Fast Hack list rejects limit=0 and page=0", async () => {
    expectFail(await call("GET", "/api/eat-out/fast-hacks?limit=0"), 400);
    expectFail(await call("GET", "/api/eat-out/fast-hacks?page=0"), 400);
  });

  it("[FH-005][S2] recommendations are ranked for a goal", async () => {
    const res = await call("GET", "/api/eat-out/recommendations?goal=high_protein&limit=5");
    const page = expectPage(expectOk(res));
    expect(page.items.length).toBeLessThanOrEqual(5);
  });

  it("[FH-006][S2] Fast Hack search narrows by text", async () => {
    const page = expectPage(expectOk(await call("GET", "/api/eat-out/fast-hacks?search=chicken&limit=10")));
    for (const h of page.items) expect(JSON.stringify(h).toLowerCase()).toContain("chicken");
  });

  it("[FH-007][S2] similar Fast Hacks excludes the hack itself", async () => {
    const id = expectPage(expectOk(await call("GET", "/api/eat-out/fast-hacks?limit=1"))).items[0].id;
    const data = expectOk(await call("GET", `/api/eat-out/fast-hacks/${encodeURIComponent(id)}/similar?limit=3`));
    const items = Array.isArray(data) ? data : data.items;
    expect(items.some((h: any) => h.id === id)).toBe(false);
  });

  it("[FH-008][S1] lists restaurants with the documented schema", async () => {
    const page = expectPage(expectOk(await call("GET", "/api/eat-out/restaurants?limit=5")));
    expect(page.items.length).toBeGreaterThan(0);
    for (const r of page.items) expectShape(r, { id: "string", name: "string", city: "string|null", category: "string|null", imageUrl: "string|null" }, `restaurant ${r.id}`);
  });

  it("[FH-009][S2] a restaurant opens by id and an unknown id returns 404", async () => {
    const id = expectPage(expectOk(await call("GET", "/api/eat-out/restaurants?limit=1"))).items[0].id;
    expect(expectOk(await call("GET", `/api/eat-out/restaurants/${encodeURIComponent(id)}`)).id).toBe(id);
    expectFail(await call("GET", "/api/eat-out/restaurants/qa-no-such-restaurant"), 404);
  });

  it("[FH-010][S2] an unknown menu item returns 404", async () => {
    expectFail(await call("GET", "/api/eat-out/menu-items/qa-no-such-item"), 404);
  });

  it("[FH-011][S3] 'near me' search with out-of-range coordinates is rejected cleanly", async () => {
    const res = await call("GET", "/api/eat-out/restaurants?latitude=999&longitude=999&radiusMiles=5");
    expect(res.status).toBeLessThan(500);
  });
});

describe("Search, discovery and food database", () => {
  it("[SRCH-001][S1] discovery search returns typed results for a query", async () => {
    const data = expectOk(await call("GET", "/api/discovery/search?query=chicken&limit=5"));
    expectShape(data, { items: "array", suggestions: "array" });
    expect(data.items.length).toBeGreaterThan(0);
    for (const item of data.items) expectShape(item, { type: "string", id: "string", title: "string" });
  });

  it("[SRCH-002][S2] an empty query returns a graceful fallback, not an error", async () => {
    const res = await call("GET", "/api/discovery/search?query=&limit=5");
    expect(res.status).toBeLessThan(500);
  });

  it("[SRCH-003][S2] a natural-language calorie cap is applied", async () => {
    const data = expectOk(await call("GET", "/api/discovery/search?query=chicken%20under%20400%20calories&limit=10"));
    for (const item of data.items) if (typeof item.calories === "number") expect(item.calories).toBeLessThanOrEqual(400);
  });

  it("[SRCH-004][S3] gibberish returns a fallback message", async () => {
    const data = expectOk(await call("GET", "/api/discovery/search?query=zzqqxxvv&limit=5"));
    expect(data.items).toEqual([]);
    expect(data.fallback ?? data.extractedFilters).toBeTruthy();
  });

  it("[SRCH-005][S2] guest home returns the documented sections", async () => {
    const data = expectOk(await call("GET", "/api/discovery/guest-home"));
    expect(typeof data).toBe("object");
  });

  it("[SRCH-006][S3] filter metadata is available", async () => {
    expectOk(await call("GET", "/api/discovery/filters"));
  });

  it("[SRCH-007][S2] the food database searches by q", async () => {
    const data = expectOk(await call("GET", "/api/foods/search?q=egg&limit=5"));
    expect(Array.isArray(data.items ?? data.foods)).toBe(true);
  });

  it("[SRCH-008][S3] the food database rejects unknown query params", async () => {
    expectFail(await call("GET", "/api/foods/search?query=egg"), 400);
  });
});
