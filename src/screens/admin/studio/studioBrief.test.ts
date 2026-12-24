import { describe, expect, it } from "vitest";
import { angleFromPreset, compileStudioPrompt, editConstraintMessage, resolveBrief } from "./studioBrief";

describe("Image Studio brief", () => {
  it("builds four distinct Recipe prompts without changing the overhead rule", () => {
    const result = resolveBrief({ kind: "recipe", text: "Tomato lentil soup — lentils, tomatoes and carrots" });
    if (!("brief" in result)) throw new Error(result.question);
    expect(result.brief).toMatchObject({ cameraAngle: "overhead_90deg", vessel: "plain_dishware", background: "#FFFFFF" });
    const prompts = Array.from({ length: 4 }, (_, option) => compileStudioPrompt(result.brief, option));
    expect(new Set(prompts).size).toBe(4);
    for (const prompt of prompts) expect(prompt).toMatch(/exactly 90 degrees[\s\S]+extra props/i);
    expect(prompts[0]).toContain("lentils, tomatoes and carrots");
  });

  it("uses eye level and blank packaging for a named Fast Hack", () => {
    const result = resolveBrief({ kind: "fast_hack", restaurant: "Chick-fil-A", text: "Crispy Chicken Sandwich — lettuce, pickles; omit sauce" });
    if (!("brief" in result)) throw new Error(result.question);
    expect(result.brief.cameraAngle).toBe("eye_level_0deg");
    expect(result.brief.restaurant).toBe("Chick-fil-A");
    expect(compileStudioPrompt(result.brief)).toMatch(/Straight-on horizontal side view[\s\S]+/);
    expect(compileStudioPrompt(result.brief)).toContain("It is completely blank: no logo, brand name");
    expect(compileStudioPrompt(result.brief)).toContain("omit sauce");
  });

  it("never gives a recipe a restaurant", () => {
    const result = resolveBrief({ kind: "recipe", restaurant: "Taco Bell", text: "Lemon salmon plate" });
    if (!("brief" in result)) throw new Error(result.question);
    expect(result.brief.restaurant).toBeUndefined();
  });

  it("asks one missing thing, keeps the answer and does not re-ask the dish", () => {
    const data = { kind: "recipe" as const, text: "Chicken — chopped chicken, carrots and potatoes" };
    expect(resolveBrief(data)).toMatchObject({ missing: "form" });
    expect(resolveBrief({ ...data, answers: { form: "bowl" } })).toMatchObject({
      brief: { dish: "Chicken", cameraAngle: "overhead_90deg", visibleDetails: "chopped chicken, carrots and potatoes" },
    });
    expect(resolveBrief({ kind: "fast_hack", text: "something" })).toMatchObject({ missing: "dish" });
    expect(resolveBrief({ kind: "fast_hack", text: "Custom bowl" })).toMatchObject({ missing: "ingredients" });
    expect(resolveBrief({ kind: "fast_hack", text: "Custom bowl", answers: { ingredients: "Rice, beans and salsa" } })).toHaveProperty("brief");
  });

  it("falls back to the restaurant preset's angle when the dish doesn't decide it", () => {
    const result = resolveBrief({ kind: "fast_hack", text: "Spicy deluxe", presetAngle: "overhead_90deg" });
    expect(result).toMatchObject({ brief: { cameraAngle: "overhead_90deg" } });
  });

  it("keeps the visual guardrails on edits", () => {
    expect(editConstraintMessage("Switch to a black background")).toContain("white background");
    expect(editConstraintMessage("Use a side view")).toBeTruthy();
    expect(editConstraintMessage("Make the lighting brighter")).toBeUndefined();
  });

  it("reads an angle out of a preset's key", () => {
    expect(angleFromPreset("eye_level_0deg")).toBe("eye_level_0deg");
    expect(angleFromPreset("overhead_90deg")).toBe("overhead_90deg");
    expect(angleFromPreset("high_angle_75deg")).toBeUndefined();
    expect(angleFromPreset(undefined)).toBeUndefined();
  });
});
