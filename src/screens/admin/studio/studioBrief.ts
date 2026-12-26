/**
 * Turns what an operator types ("Crispy chicken sandwich: lettuce, pickles") into a visual brief, asks at most one
 * clarifying question at a time, and compiles the prompt sent to the image service. Ported from the ForkStudio
 * handoff (`src/studio/studioBrief.ts`); the camera keys match the ones our image API documents.
 */
import { ANGLE_BY_FOOD, BACKDROP, BACKDROP_NAME, buildPrompt } from "./promptSystem/buildPrompt";
import { findPackaging, inferFoodType } from "./promptSystem/restaurantStore";

export type FoodAngle = "eye_level_0deg" | "overhead_90deg";
export type BriefKind = "recipe" | "fast_hack";
export type Missing = "dish" | "form" | "ingredients";

export interface BriefInput {
  kind: BriefKind;
  text: string;
  restaurant?: string;
  /** The restaurant preset's own camera angle, used when the dish name doesn't decide it. */
  presetAngle?: FoodAngle;
  answers?: Partial<Record<Missing, string>>;
}

export interface VisualBrief {
  kind: BriefKind;
  dish: string;
  visibleDetails: string;
  cameraAngle: FoodAngle;
  restaurant?: string;
  /** The studio backdrop (see `BACKDROP`). */
  background: typeof BACKDROP;
  foodType?: string;
  packaging?: string;
  vessel: "plain_dishware" | "clear_unbranded_packaging";
}

export type BriefResult = { question: string; missing: Missing } | { brief: VisualBrief };

const FORM_QUESTION = "How is it served: a sandwich, burger or wrap, or in a bowl or on a plate?";
const DISH_QUESTION = "What dish should the photo show?";
const INGREDIENTS_QUESTION = "Which ingredients or changes should be visible in the photo?";

const normalize = (text: string) => text.trim().replace(/\s+/g, " ").slice(0, 1800);

const OVERHEAD =
  /\b(bowls?|plates?|soups?|salads?|stews?|pastas?|oats|oatmeal|yogurt|pizzas?|ramekin|nachos|nuggets|tenders|wings)\b/i;
const EYE =
  /\b(sandwich(?:es)?|(?:cheese|ham|veggie)?burgers?|wraps?|crunchwrap|burritos?(?! bowl)|tacos?|subs?|hoagies?|hot ?dogs?|fries|milkshakes?|shakes?|big mac|whopper|griddle sandwich)\b/i;
const AMBIGUOUS =
  /^(?:something|food|a dish|a recipe|a fast hack|lunch|dinner|breakfast|meal|image|photo|make|surprise me)(?:\s*(?:please|for me))?[.!?]*$/i;
const GENERIC_CUSTOM = /^(?:custom|house|signature|loaded|special)\s+(?:(?:chicken|beef|veggie)\s+)?(?:bowl|sandwich|burger|salad|wrap|plate|soup)$/i;
const LEAD_IN =
  /^(?:(?:please )?(?:create|generate|make|show me|shoot|photograph)\s+(?:(?:a|an|the)\s+)?(?:(?:food\s+)?(?:photo|image|picture)\s+of\s+)?|(?:a|an)\s+)/i;

/** The dish name, the visible details and the camera. Ask one question when something that decides the shot is missing. */
export function resolveBrief(input: BriefInput): BriefResult {
  const raw = normalize(input.answers?.dish || input.text);
  const [title = "", ...parts] = raw.split(/\s+[—–]\s+|:\s+/);
  const dish = normalize(title.replace(LEAD_IN, "")).replace(/[.!?]+$/, "");
  if (!dish || AMBIGUOUS.test(dish) || /^(?:a |the )?(?:photo|picture|image) of$/i.test(dish)) {
    return { missing: "dish", question: DISH_QUESTION };
  }
  const answeredForm = normalize(input.answers?.form ?? "");
  const form = answeredForm || (OVERHEAD.test(dish) || EYE.test(dish) ? dish : raw);
  const side = EYE.test(form);
  const above = OVERHEAD.test(form);
  const restaurant = input.kind === "fast_hack" ? normalize(input.restaurant || "") || undefined : undefined;
  // A restaurant's packaging record decides the camera for its dishes.
  const item = restaurant ? findPackaging(restaurant, answeredForm ? `${dish} ${answeredForm}` : dish) : undefined;
  const cameraAngle: FoodAngle | undefined = item
    ? ANGLE_BY_FOOD[item.foodType] === "horizontal"
      ? "eye_level_0deg"
      : "overhead_90deg"
    : side && above
      ? input.presetAngle
      : side
        ? "eye_level_0deg"
        : above
          ? "overhead_90deg"
          : input.presetAngle;
  if (!cameraAngle) return { missing: "form", question: FORM_QUESTION };
  const details = normalize([parts.join(" — "), input.answers?.ingredients].filter(Boolean).join(" — "));
  if (!details && GENERIC_CUSTOM.test(dish)) return { missing: "ingredients", question: INGREDIENTS_QUESTION };
  return {
    brief: {
      kind: input.kind,
      dish: dish.slice(0, 120),
      visibleDetails: details,
      restaurant,
      foodType:
        item?.foodType ??
        inferFoodType(form, cameraAngle === "eye_level_0deg" ? "horizontal" : "overhead"),
      packaging: item?.packaging,
      cameraAngle,
      background: BACKDROP,
      vessel: input.kind === "recipe" ? "plain_dishware" : "clear_unbranded_packaging",
    },
  };
}

/** One composition per option, so four requests don't return four near-identical frames. */
export const COMPOSITION_VARIANTS = ["Balanced hero crop", "Slightly tighter crop", "More breathing room", "Softer shadow and natural arrangement"];

const PAPER = "sits on an opened sheet of plain white greaseproof paper";
const BOWL = "plain round takeout bowl, lid removed";
const TRAY = "plain paper-lined takeout tray";
/** Packaging when a restaurant has no record for the dish. */
const FALLBACK: Record<string, string> = {
  fries: "plain white paperboard fry carton",
  drink: "plain clear plastic cup with a flat lid",
  shake: "plain clear plastic cup with a domed lid",
  bucket: "plain white paper bucket",
  bowl: BOWL,
  salad: BOWL,
  soup: BOWL,
  dessert: "plain paper cup",
  pizza: "open plain corrugated pizza box",
  plate: "plain moulded-fibre takeout tray",
  nachos: TRAY,
  nuggets: TRAY,
  tenders: TRAY,
  chicken: TRAY,
  wings: TRAY,
  sides: TRAY,
};

/** The handoff's prompt system (`promptSystem/buildPrompt.ts`), plus one composition per option. */
export function compileStudioPrompt(brief: VisualBrief, option = 0): string {
  const eye = brief.cameraAngle === "eye_level_0deg";
  const foodType =
    brief.foodType ??
    inferFoodType(`${brief.dish} ${brief.visibleDetails.split(/[,;.]/)[0]}`, eye ? "horizontal" : "overhead") ??
    (eye ? "burger" : "bowl");
  const prompt = buildPrompt({
    dish: brief.dish,
    ingredients: [brief.visibleDetails || "Only ingredients explicit in the dish name; no speculative extras"],
    foodType,
    packaging: brief.kind === "fast_hack" ? (brief.packaging ?? FALLBACK[foodType] ?? PAPER) : undefined,
  });
  const n = COMPOSITION_VARIANTS.length;
  return `${prompt}\n\nComposition option: ${COMPOSITION_VARIANTS[((option % n) + n) % n]}. Keep camera, food and packaging fixed.`;
}

export const STUDIO_NEGATIVE_PROMPT =
  "text, logos, brand marks, watermark, branded packaging, hands, faces, props, decorative garnishes, gradient, vignette, horizon line, harsh or long cast shadows";

/** A message when an edit asks for something the house rules lock (grey background, camera, packaging). */
export function editConstraintMessage(instruction: string): string | undefined {
  if (
    /(?:black|dark|colored|coloured|marble|wood(?:en)?)\s+(?:background|backdrop|surface)|(?:change|switch).{0,25}(?:camera|angle|packaging|vessel)|\b(?:overhead|eye.level|from above|side view)\b/i.test(
      instruction,
    )
  ) {
    return `Keep the ${BACKDROP_NAME} background, camera angle and packaging. Try a lighting or crop change instead.`;
  }
  return undefined;
}

/** Fast Hack restaurant presets name an angle in the API's own vocabulary; anything else is left to the dish. */
export function angleFromPreset(key: string | undefined): FoodAngle | undefined {
  if (!key) return undefined;
  if (/overhead|(?:^|[^0-9])90deg|top/i.test(key)) return "overhead_90deg";
  if (/eye|(?:^|[^0-9])0deg|side/i.test(key)) return "eye_level_0deg";
  return undefined;
}
