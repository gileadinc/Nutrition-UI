import type { Vessel } from "./imageLibrary";

/**
 * MOCK data for the Studio's "Try a sample" prompts. No image model is connected, so the example
 * results reuse photos already in the app (`public/img/food-cards-v2`) to show a client roughly what
 * generated options could look like. They are labelled as samples wherever they appear.
 */
export interface StudioSample {
  id: string;
  dish: string;
  components: string;
  vessel: Vessel;
  /** Four example "results", best match first (file names without size or extension). */
  photos: [string, string, string, string];
}

const PHOTO = (name: string) => `/img/food-cards-v2/${name}-1024.webp`;

export const STUDIO_SAMPLES: StudioSample[] = [
  {
    id: "salmon",
    dish: "Lemon herb salmon",
    components: "150 g salmon fillet, 100 g roast potatoes, lemon wedge, parsley",
    vessel: "plate",
    photos: ["07-lemon-herb-salmon", "16-baked-chicken-sweet-potato", "08-grilled-chicken-grain-bowl", "04-harvest-bowl"],
  },
  {
    id: "burrito-bowl",
    dish: "Chicken burrito bowl",
    components: "120 g grilled chicken, 100 g rice, black beans, tomato, avocado",
    vessel: "bowl",
    photos: ["01-chicken-bowl", "08-grilled-chicken-grain-bowl", "18-lean-beef-rice-bowl", "04-harvest-bowl"],
  },
  {
    id: "yogurt",
    dish: "Greek yogurt with berries",
    components: "200 g Greek yogurt, mixed berries, honey, granola",
    vessel: "bowl",
    photos: ["09-greek-yogurt-berries", "17-overnight-oats-apple", "13-spinach-eggs-toast", "10-turkey-avocado-wrap"],
  },
  {
    id: "lentil-soup",
    dish: "Red lentil soup",
    components: "red lentils, carrot, onion, olive oil, lemon",
    vessel: "bowl",
    photos: ["11-red-lentil-soup", "15-chickpea-cucumber-salad", "12-tofu-vegetable-stir-fry", "04-harvest-bowl"],
  },
  {
    id: "tacos",
    dish: "Shrimp cabbage tacos",
    components: "shrimp, cabbage slaw, two small tortillas, lime",
    vessel: "plate",
    photos: ["14-shrimp-cabbage-tacos", "06-mediterranean-veggie-sandwich", "10-turkey-avocado-wrap", "02-turkey-sandwich"],
  },
  {
    id: "eggs-toast",
    dish: "Spinach eggs on toast",
    components: "two eggs, wilted spinach, whole-wheat toast",
    vessel: "plate",
    photos: ["13-spinach-eggs-toast", "09-greek-yogurt-berries", "17-overnight-oats-apple", "10-turkey-avocado-wrap"],
  },
];

export const samplePhoto = (name: string) => PHOTO(name);

const words = (s: string) => s.toLowerCase().match(/[a-z]{4,}/g) ?? [];

/** The sample whose dish shares a word with what was typed, so typed prompts can show a result too. */
export function matchSample(dish: string): StudioSample | null {
  const typed = new Set(words(dish));
  if (!typed.size) return null;
  return STUDIO_SAMPLES.find((s) => words(s.dish).some((w) => typed.has(w))) ?? null;
}

/** The prompt the Studio would send, built from the fixed house style plus the dish details. */
export function buildPrompt(dish: string, components: string, vessel: Vessel, houseNote: string): string {
  const view = vessel === "bowl" ? "overhead 90-degree view" : "45-degree three-quarter view";
  return [
    "Use case: photorealistic-natural",
    "Asset type: nutrition app recipe photography",
    `Primary request: Create a realistic food photograph of ${dish.trim() || "the dish"}.`,
    `Subject: one honest single-serving portion${components.trim() ? ` containing ${components.trim()}` : ""}, arranged naturally in one matte warm-white ceramic ${vessel}.`,
    "Composition/framing: native 4:3 landscape; subject centered and fills 60-70% of frame; must survive center crops to 1:1 and 16:9.",
    `Camera: ${view}.`,
    "Lighting/mood: one soft daylight source from upper left with gentle falloff; calm and warm.",
    "Scene/backdrop: pale natural wood or warm linen.",
    `House note: ${houseNote}`,
    "Constraints: exactly one dish and one vessel; physically plausible food; no text or numerals.",
    "Avoid: hands, faces, logos, brand marks, steam, black slate, marble, dark moody boards, flash, hyper-glossy AI sheen, or watermark.",
  ].join("\n");
}
