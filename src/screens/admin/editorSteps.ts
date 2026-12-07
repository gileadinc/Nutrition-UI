import type { AdminContentKind } from "@/lib/api";
import type { IconName } from "@/components/Icon";

/** How the catalogue editor splits each kind's fields into steps. */
export interface EditorStep {
  id: string;
  label: string;
  icon: IconName;
  intro: string;
  fields: string[];
}

const IMAGE: EditorStep = {
  id: "image",
  label: "Image",
  icon: "image",
  intro: "Shown on the card, in the house style.",
  fields: ["imageUrl"],
};

const NUTRITION: EditorStep = {
  id: "nutrition",
  label: "Nutrition",
  icon: "chartBar",
  intro: "Per serving. Shown on the card and used for goal fit.",
  fields: ["calories", "protein", "carbs", "fat"],
};

export const EDITOR_STEPS: Record<AdminContentKind, EditorStep[]> = {
  recipes: [
    {
      id: "basics",
      label: "Basics",
      icon: "legalDocument",
      intro: "What people see first in the app.",
      fields: ["title", "category", "description", "goalTags"],
    },
    {
      id: "recipe",
      label: "Recipe",
      icon: "restaurantMenu",
      intro: "How long it takes and how to make it.",
      fields: ["prepTimeMinutes", "servings", "ingredients", "steps"],
    },
    NUTRITION,
    IMAGE,
  ],
  "fast-hacks": [
    {
      id: "basics",
      label: "Basics",
      icon: "legalDocument",
      intro: "What people see first in the app.",
      fields: ["title", "outcome", "description", "goalTags"],
    },
    IMAGE,
    {
      id: "order",
      label: "Where to order",
      icon: "restaurant",
      intro: "The restaurant and menu item this hack is for.",
      fields: ["restaurantId", "menuItemId"],
    },
  ],
  restaurants: [
    {
      id: "basics",
      label: "Basics",
      icon: "legalDocument",
      intro: "The name, cuisine and a short summary.",
      fields: ["name", "category", "summary", "bestForGoals"],
    },
    { ...IMAGE, fields: ["imageUrl", "logoUrl"], intro: "Optional — shown only in this console." },
    {
      id: "location",
      label: "Location",
      icon: "location",
      intro: "Where it is, for nearby results.",
      fields: ["city", "state", "distanceMiles", "latitude", "longitude"],
    },
    {
      id: "details",
      label: "Details",
      icon: "task",
      intro: "How much of the menu has been tested.",
      fields: ["testedOrderCount"],
    },
  ],
  "menu-items": [
    {
      id: "basics",
      label: "Basics",
      icon: "legalDocument",
      intro: "Which restaurant, and what the item is.",
      fields: ["restaurantId", "name", "description", "goalTags"],
    },
    IMAGE,
    NUTRITION,
    {
      id: "order",
      label: "How to order",
      icon: "restaurantMenu",
      intro: "What to say at the counter, and why it works.",
      fields: ["whatToOrder", "swaps", "whyThisWorks"],
    },
  ],
};

export const UNITS: Record<string, string> = {
  calories: "kcal",
  protein: "g",
  carbs: "g",
  fat: "g",
  prepTimeMinutes: "min",
  distanceMiles: "mi",
};

export const PLACEHOLDERS: Record<string, string> = {
  title: "e.g. Red Lentil Soup",
  name: "e.g. Panera Bread",
  outcome: "e.g. Under 500 kcal, 40 g protein",
  ingredients: "e.g. 1 cup red lentils",
  steps: "e.g. Rinse the lentils",
  whatToOrder: "e.g. Ask for the bowl without rice",
  swaps: "e.g. Swap fries for side salad",
  goalTags: "e.g. high-protein",
  bestForGoals: "e.g. weight-loss",
  imageUrl: "https://…",
  logoUrl: "https://…",
};
