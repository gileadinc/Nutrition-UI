import { describe, expect, it } from "vitest";
import type { AdminItem } from "@/lib/api";
import {
  STARTERS,
  publishedCatalogTemplates,
  searchTemplates,
  starterValues,
  templateValues,
  type CatalogTemplate,
} from "./catalogTemplates";

const recipes: AdminItem[] = [
  {
    id: "r1",
    status: "PUBLISHED",
    title: "Lemon Herb Salmon",
    description: "Salmon with lemon.",
    category: "Dinner",
    goalTags: ["high_protein"],
    ingredients: ["2 salmon fillets", "1 lemon"],
    steps: ["Bake for 12 minutes"],
    calories: 410,
    protein: 38,
    imageUrl: "https://cdn.example/salmon.jpg",
  },
  { id: "r2", status: "DRAFT", title: "Secret Draft Soup", description: "Not ready.", ingredients: ["water"] },
  { id: "r3", status: "IN_REVIEW", title: "Review Stew", description: "Waiting." },
];
const hacks: AdminItem[] = [
  {
    id: "h1",
    status: "published",
    title: "Burrito Bowl Hack",
    outcome: "Under 600 kcal",
    description: "Bowl with double chicken.",
    restaurantId: "chipotle-id",
    menuItemId: "m1",
    goalTags: ["high_protein"],
  },
];

const catalog = (): CatalogTemplate[] => [
  ...publishedCatalogTemplates(recipes, "recipes"),
  ...publishedCatalogTemplates(hacks, "fast-hacks", new Map([["chipotle-id", "Chipotle"]])),
];

describe("publishedCatalogTemplates", () => {
  it("offers only published recipes and Fast Hacks", () => {
    expect(catalog().map((t) => t.id)).toEqual(["r1", "h1"]);
  });

  it("keeps ingredient text as hints and resolves the restaurant name", () => {
    const [recipe, hack] = catalog();
    expect(recipe.ingredientHints).toEqual(["2 salmon fillets", "1 lemon"]);
    expect(recipe.tags).toEqual(["high_protein", "Dinner"]);
    expect(hack.location).toBe("Chipotle");
    expect(hack.key).toBe("fast-hacks:h1");
  });
});

describe("searchTemplates", () => {
  it("returns nothing for an empty query", () => {
    expect(searchTemplates("   ", catalog())).toEqual([]);
  });

  it("matches every term across title, restaurant, ingredients and type", () => {
    const ids = (q: string) => searchTemplates(q, catalog()).map((r) => r.id);
    expect(ids("salmon lemon")).toContain("catalog:recipes:r1");
    expect(ids("chipotle bowl")).toContain("catalog:fast-hacks:h1");
    expect(ids("fast hack chipotle")).toContain("catalog:fast-hacks:h1");
    expect(ids("fillets")).toEqual(["catalog:recipes:r1"]);
  });

  it("is accent and punctuation tolerant, and never finds unpublished items", () => {
    expect(searchTemplates("Lémon  herb!", catalog()).map((r) => r.id)).toContain("catalog:recipes:r1");
    expect(searchTemplates("secret draft", catalog())).toEqual([]);
    expect(searchTemplates("review stew", catalog())).toEqual([]);
  });

  it("hides a quick template once the catalogue has a published card with the same name", () => {
    const results = searchTemplates("lemon herb salmon", catalog());
    expect(results.filter((r) => r.title === "Lemon Herb Salmon")).toHaveLength(1);
    expect("source" in results[0]).toBe(true);
    // Without a catalogue the built-in starter is offered instead.
    expect("starter" in searchTemplates("lemon herb salmon", [])[0]).toBe(true);
  });

  it("ranks titles that start with the query first", () => {
    const starters = [
      { ...STARTERS[0], id: "a", title: "Grilled Chicken Bowl", chain: "" },
      { ...STARTERS[0], id: "b", title: "Chicken Soup", chain: "" },
    ];
    expect(searchTemplates("chicken", [], starters).map((r) => r.title)).toEqual(["Chicken Soup", "Grilled Chicken Bowl"]);
  });
});

describe("copying a template", () => {
  it("builds a draft copy that leaves the photo and menu-item link behind", () => {
    const [recipe, hack] = catalog();
    const copy = templateValues(recipe);
    expect(copy.title).toBe("Lemon Herb Salmon (copy)");
    expect(copy.imageUrl).toBe("");
    expect(copy.ingredients).toBe("2 salmon fillets\n1 lemon");
    expect(copy.calories).toBe("410");
    expect(templateValues(hack).menuItemId).toBe("");
    expect(templateValues(hack).restaurantId).toBe("chipotle-id");
    // The source record is untouched.
    expect(recipes[0].title).toBe("Lemon Herb Salmon");
  });

  it("fills a starter and matches its restaurant by name", () => {
    const starter = STARTERS.find((s) => s.chain === "Chipotle")!;
    expect(starterValues(starter, [{ id: "c1", name: "Chipotle" }]).restaurantId).toBe("c1");
    expect(starterValues(starter, []).restaurantId).toBeUndefined();
    expect(starterValues(starter).title).toBe("Double Carnitas Bowl");
  });
});
