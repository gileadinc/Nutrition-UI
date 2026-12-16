import { describe, expect, it } from "vitest";
import { fieldsFromText } from "./documentReader";

const TEXT = `Lemon Garlic Chicken
A quick weeknight dinner.
Ingredients
- 200 g chicken breast
- 1 lemon
Method
1. Season the chicken.
2. Cook for 12 minutes.
Calories 420
Protein 38 g
Carbs 12 g
Fat 14 g`;

describe("fieldsFromText", () => {
  it("keeps the nutrition lines out of the method and reads the intro as the description", () => {
    const fields = Object.fromEntries(fieldsFromText(TEXT, "recipes").map((f) => [f.field, f.value]));
    expect(fields).toMatchObject({
      title: "Lemon Garlic Chicken",
      description: "A quick weeknight dinner.",
      ingredients: "200 g chicken breast\n1 lemon",
      steps: "Season the chicken.\nCook for 12 minutes.",
      calories: "420",
      protein: "38",
      carbs: "12",
      fat: "14",
    });
  });
});
