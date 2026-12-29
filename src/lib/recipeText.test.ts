import { describe, expect, it } from "vitest";
import { cleanDescription, cleanTitle } from "./recipeText";
import { fillAmounts, ingredientMacros, newIngredient, parseIngredients } from "./store/customRecipes";

describe("catalogue text tidy-ups", () => {
  it("drops quotes that wrap a whole name, and only those", () => {
    expect(cleanTitle("‘Cookie Dough’")).toBe("Cookie Dough");
    expect(cleanTitle("‘Chick-Fil-A’ Kale Salad")).toBe("‘Chick-Fil-A’ Kale Salad");
    expect(cleanTitle("‘Big’ and ‘Small’")).toBe("‘Big’ and ‘Small’");
  });

  it("hides a description that starts mid-sentence", () => {
    expect(cleanDescription("pie filling into the center.")).toBe("");
    expect(cleanDescription("(depending on spice preference)")).toBe("");
    expect(cleanDescription("Crisp the dumplings.")).toBe("Crisp the dumplings.");
  });
});

describe("parseIngredients amounts", () => {
  const read = (line: string) => {
    const [i] = parseIngredients(line);
    return [i.quantity, i.unit];
  };

  it("reads fractions and mixed numbers", () => {
    expect(read("⅓ cup keto flour")).toEqual([0.33, "cup"]);
    expect(read("1½ cups milk")).toEqual([1.5, "cup"]);
    expect(read("1 1/2 cups milk")).toEqual([1.5, "cup"]);
    expect(read("1/4 cup marshmallows")).toEqual([0.25, "cup"]);
  });

  it("reads scoops and bare counts as pieces", () => {
    expect(read("1 scoop marshmallow milk")).toEqual([1, "piece"]);
    expect(read("6, halved, red cherries")).toEqual([6, "piece"]);
  });

  it("leaves a line without an amount empty", () => {
    expect(read("monk fruit")).toEqual([null, "g"]);
  });
});

describe("older recipes and cup weights", () => {
  it("fills an empty amount from the name", () => {
    const [i] = fillAmounts([newIngredient(null, "⅓ cup keto flour")]);
    expect([i.name, i.quantity, i.unit]).toEqual(["keto flour", 0.33, "cup"]);
  });

  it("weighs a cup of oats as oats, not water", () => {
    const [oats] = parseIngredients("1 cup rolled oats");
    const [same] = parseIngredients("90 g rolled oats");
    expect(ingredientMacros(oats).macros.calories).toBeCloseTo(ingredientMacros(same).macros.calories);
  });
});
