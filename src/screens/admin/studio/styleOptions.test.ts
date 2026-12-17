import { describe, expect, it } from "vitest";
import { choicesFor, cleanStyle, instructionFor, labelOf } from "./styleOptions";

describe("studio style options", () => {
  it("words options the way the chat understands them", () => {
    expect(instructionFor("surfaceStyle", { key: "soft_alabaster_stone" })).toBe("Try a soft alabaster stone background");
    expect(instructionFor("cameraAngle", { key: "eye_level_0deg" })).toBe("Switch to an eye-level 0 degree angle");
    expect(instructionFor("garnishLevel", { key: "none" })).toBe("Remove the garnish");
  });

  it("reads selector values from the config in any documented shape, else falls back", () => {
    expect(choicesFor({ amendmentOptions: { surface_style: ["a", "b"] } } as never, "surfaceStyle")).toEqual([{ key: "a" }, { key: "b" }]);
    expect(choicesFor({ amendmentOptions: { surfaceStyle: { x: "X label" } } } as never, "surfaceStyle")).toEqual([{ key: "x", label: "X label" }]);
    expect(choicesFor(null, "garnishLevel").map((c) => c.key)).toEqual(["minimal_1_2", "none"]);
  });

  it("labels known keys and humanizes the rest", () => {
    expect(labelOf({ key: "warm_linen_stone" })).toBe("Warm linen stone");
    expect(labelOf({ key: "foo_bar" })).toBe("Foo bar");
  });

  it("sends only what was changed, keeping a seed of 0", () => {
    expect(cleanStyle({ surfaceStyle: "", seed: 0, guidanceScale: NaN, cameraAngle: "x" })).toEqual({ seed: 0, cameraAngle: "x" });
  });
});
