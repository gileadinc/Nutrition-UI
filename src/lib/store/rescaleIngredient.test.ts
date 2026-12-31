import { describe, expect, it } from "vitest";
import { ageFromDob } from "@/lib/nutrition";
import { rescaleIngredient, type RecipeIngredient } from "./customRecipes";

const oats: RecipeIngredient = {
  id: "1",
  name: "oats",
  refId: null,
  quantity: 2,
  unit: "cup",
  macros: { calories: 620, protein: 20, carbs: 100, fat: 10 },
};

describe("rescaleIngredient", () => {
  it("halves the stored nutrition when the amount is halved", () => {
    expect(rescaleIngredient(oats, { ...oats, quantity: 1 }).macros?.calories).toBe(310);
  });

  it("leaves a cleared amount alone", () => {
    expect(rescaleIngredient(oats, { ...oats, quantity: null }).macros?.calories).toBe(620);
  });

  it("drops the values when the units can't be compared", () => {
    expect(rescaleIngredient(oats, { ...oats, unit: "piece" }).macros).toBeNull();
  });
});

describe("ageFromDob", () => {
  it("rejects a date that doesn't exist", () => {
    expect(ageFromDob("02/31/1990")).toBeNull();
    expect(ageFromDob("02/28/1990")).not.toBeNull();
  });
});
