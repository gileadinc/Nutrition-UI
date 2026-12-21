import type { AdminItem } from "@/lib/api";
import { contentType, toFormValues, type FormValues } from "../contentTypes";

/**
 * "Start from existing content". Ported from the handoff's catalogTemplates.ts, but the source is our
 * admin catalogue: only PUBLISHED recipes and Fast Hacks are offered, a template is always copied
 * into a new draft, and the original is never edited.
 */

export type TemplateKind = "recipes" | "fast-hacks";

export interface CatalogTemplate {
  /** `${kind}:${id}`, the value of the `?template=` query that opens the copy. */
  key: string;
  id: string;
  kind: TemplateKind;
  title: string;
  description: string;
  /** Only used to show the result; a copy never inherits the source's photo (it needs its own approval). */
  imageUrl: string;
  /** Fast Hacks: the restaurant the order is from. */
  location: string;
  restaurantId: string;
  menuItemId: string;
  tags: string[];
  /** Ingredient lines as written. They have no weights, so they are never read as macros. */
  ingredientHints: string[];
  steps: string[];
  calories: number | null;
  item: AdminItem;
}

/** A built-in starting point that needs no catalogue (the handoff's "Quick templates"). */
export interface StudioStarter {
  id: string;
  kind: TemplateKind;
  title: string;
  /** Restaurant, for a Fast Hack. */
  chain: string;
  tags: string[];
  desc: string;
  img: string;
}

const food = (slug: string) => `/img/food-cards-v2/${slug}-640.webp`;
const recipe = (title: string, slug: string, desc: string, tags: string[] = []): StudioStarter => ({
  id: slug,
  kind: "recipes",
  title,
  chain: "",
  tags,
  desc,
  img: food(slug),
});
const hack = (title: string, chain: string, slug: string, desc: string): StudioStarter => ({
  id: `hack-${slug}`,
  kind: "fast-hacks",
  title,
  chain,
  tags: [],
  desc,
  img: food(slug),
});

export const STARTERS: StudioStarter[] = [
  hack("Double Carnitas Bowl", "Chipotle", "01-chicken-bowl", "Carnitas, rice, beans, guacamole and salsa."),
  recipe("Lemon Herb Salmon", "07-lemon-herb-salmon", "Salmon with lemon, herbs, grains and roasted vegetables."),
  hack("Crispy Chicken Deluxe", "Chick-fil-A", "05-grilled-nugget-salad", "Crispy chicken on a toasted bun with lettuce, tomato and pickles."),
  recipe("Harvest Chicken Bowl", "04-harvest-bowl", "Grilled chicken with grains, roasted vegetables and greens."),
  hack("Lettuce-Wrap Burger", "In-N-Out", "18-lean-beef-rice-bowl", "Beef, lettuce, tomato and sauce in a lettuce wrap."),
  recipe("Red Lentil Soup", "11-red-lentil-soup", "Red lentils simmered with tomato and spices."),
  recipe("Greek Yogurt & Berries", "09-greek-yogurt-berries", "Plain Greek yogurt topped with mixed berries."),
  hack("Cantina Chicken Tacos", "Taco Bell", "14-shrimp-cabbage-tacos", "Chicken tacos with shredded cabbage and salsa."),
  recipe("Chickpea Cucumber Salad", "15-chickpea-cucumber-salad", "Chickpeas and cucumber with chopped vegetables."),
  recipe("Tofu & Vegetable Stir-Fry", "12-tofu-vegetable-stir-fry", "Golden tofu with colorful vegetables."),
  recipe("Turkey Avocado Wrap", "10-turkey-avocado-wrap", "A sliced wrap with turkey, avocado and greens."),
  recipe("Overnight Oats & Apple", "17-overnight-oats-apple", "Creamy overnight oats topped with pieces of apple."),
];

const lines = (v: unknown): string[] =>
  Array.isArray(v) ? v.map((x) => String(x).trim()).filter(Boolean) : typeof v === "string" ? v.split("\n").map((l) => l.trim()).filter(Boolean) : [];
const text = (v: unknown) => (v == null ? "" : String(v).trim());
const numberOf = (v: unknown) => {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() ? Number(v) : NaN;
  return Number.isFinite(n) ? n : null;
};

/** Which of the given items may be offered as a template: published recipes and Fast Hacks only. */
export const isPublished = (item: AdminItem) => text(item.status).toUpperCase() === "PUBLISHED";

export function publishedCatalogTemplates(
  items: readonly AdminItem[],
  kind: TemplateKind,
  /** Restaurant names by id, for hacks whose record carries only the id. */
  restaurantNames: ReadonlyMap<string, string> = new Map(),
): CatalogTemplate[] {
  return items.filter(isPublished).map((item) => {
    const restaurantId = text(item.restaurantId);
    const recipeKind = kind === "recipes";
    return {
      key: `${kind}:${item.id}`,
      id: item.id,
      kind,
      title: text(item.title) || "Untitled",
      description: text(item.description) || text(item.outcome),
      imageUrl: text(item.imageUrl),
      location: recipeKind ? "" : text(item.restaurantName) || restaurantNames.get(restaurantId) || "",
      restaurantId,
      menuItemId: text(item.menuItemId),
      tags: [...lines(item.goalTags), ...(recipeKind && text(item.category) ? [text(item.category)] : [])],
      ingredientHints: recipeKind ? lines(item.ingredients) : [],
      steps: recipeKind ? lines(item.steps) : [],
      calories: numberOf(item.calories),
      item,
    };
  });
}

export type TemplateResult = {
  id: string;
  kind: TemplateKind;
  title: string;
  location: string;
  image: string;
  keywords: string;
} & ({ starter: StudioStarter } | { source: CatalogTemplate });

export const normalize = (value: string) =>
  value.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

export const kindLabel = (kind: TemplateKind) => (kind === "fast-hacks" ? "Fast Food Hack" : "Home Recipe");
const titleKey = (title: string, kind: TemplateKind) => `${kind}:${normalize(title)}`;

/** Every word of the query must appear somewhere in a template's title, place, type, tags or ingredients. */
export function searchTemplates(
  query: string,
  catalog: readonly CatalogTemplate[],
  starters: readonly StudioStarter[] = STARTERS,
): TemplateResult[] {
  const normalizedQuery = normalize(query);
  const terms = normalizedQuery.split(" ").filter(Boolean);
  if (!terms.length) return [];
  const catalogTitles = new Set(catalog.map((c) => titleKey(c.title, c.kind)));
  const records: TemplateResult[] = [
    ...catalog.map<TemplateResult>((source) => ({
      id: `catalog:${source.key}`,
      kind: source.kind,
      title: source.title,
      location: source.location,
      image: source.imageUrl,
      keywords: [source.description, ...source.tags, ...source.ingredientHints].filter(Boolean).join(" "),
      source,
    })),
    // A built-in starter is hidden once the catalogue has a published card with the same name.
    ...starters
      .filter((s) => !catalogTitles.has(titleKey(s.title, s.kind)))
      .map<TemplateResult>((starter) => ({
        id: `starter:${starter.id}`,
        kind: starter.kind,
        title: starter.title,
        location: starter.chain,
        image: starter.img,
        keywords: [starter.desc, ...starter.tags].join(" "),
        starter,
      })),
  ];
  return records
    .filter((r) => {
      const haystack = normalize(
        [r.title, r.location, kindLabel(r.kind), r.kind === "fast-hacks" ? "fast hack" : "recipe", r.keywords].join(" "),
      );
      return terms.every((term) => haystack.includes(term));
    })
    .sort((a, b) => Number(normalize(b.title).startsWith(normalizedQuery)) - Number(normalize(a.title).startsWith(normalizedQuery)));
}

/**
 * The form values a copy starts with. The title says it is a copy, and the photo, link to a menu item
 * and status are left behind: the copy is its own draft and its image goes through its own approval.
 */
export function copyValues(kind: TemplateKind, item: AdminItem): FormValues {
  const values = toFormValues(contentType(kind), item);
  values.title = `${text(item.title) || "Untitled"} (copy)`;
  values.imageUrl = "";
  if ("menuItemId" in values) values.menuItemId = "";
  return values;
}

export const templateValues = (source: CatalogTemplate): FormValues => copyValues(source.kind, source.item);

/** The values a built-in starter fills in. `restaurantId` is looked up by name from our restaurants. */
export function starterValues(starter: StudioStarter, restaurants: readonly AdminItem[] = []): Partial<FormValues> {
  const wanted = normalize(starter.chain);
  const match = starter.kind === "fast-hacks" && wanted ? restaurants.find((r) => normalize(text(r.name)) === wanted) : undefined;
  return {
    title: starter.title,
    description: starter.desc,
    ...(starter.kind === "recipes" && starter.tags.length ? { goalTags: starter.tags.join("\n") } : {}),
    ...(match ? { restaurantId: match.id } : {}),
  };
}

/** The query string a new-card page reads to start from a template or a quick template. */
export const templateQuery = (source: CatalogTemplate) => `template=${encodeURIComponent(source.key)}`;
export const starterQuery = (starter: StudioStarter) => `starter=${encodeURIComponent(starter.id)}`;
