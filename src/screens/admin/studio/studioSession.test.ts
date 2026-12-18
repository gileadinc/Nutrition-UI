import { describe, expect, it } from "vitest";
import { approvalBlockers, failsWhiteEdge, matchPreset, pendingOptions } from "./studioSession";

const ready = { state: "ready" as const, keys: { hero: "k/hero.png" }, needsWhiteEdge: true, qa: { whiteEdgeVerified: true } };

describe("approval gate", () => {
  it("is open when every check is done", () => {
    expect(approvalBlockers({ option: ready, checked: 5, total: 5, alt: "Bowl", hasDish: true })).toEqual([]);
  });

  it("blocks an image whose outer edge isn't pure white", () => {
    const bad = { ...ready, qa: { whiteEdgeVerified: false } };
    expect(failsWhiteEdge(bad)).toBe(true);
    const reasons = approvalBlockers({ option: bad, checked: 5, total: 5, alt: "Bowl", hasDish: true });
    expect(reasons).toHaveLength(1);
    expect(reasons[0]).toMatch(/outer edge/);
  });

  it("only applies the edge rule when a white background was asked for", () => {
    expect(failsWhiteEdge({ needsWhiteEdge: false, qa: { whiteEdgeVerified: false } })).toBe(false);
    expect(failsWhiteEdge({ needsWhiteEdge: true, qa: {} })).toBe(false);
  });

  it("lists what is missing", () => {
    const reasons = approvalBlockers({ option: ready, checked: 2, total: 5, alt: " ", hasDish: false });
    expect(reasons.join(" ")).toMatch(/Choose the dish/);
    expect(reasons.join(" ")).toMatch(/Tick all 5 checks \(2 done\)/);
    expect(reasons.join(" ")).toMatch(/alt text/);
  });

  it("blocks an option with no saved copy", () => {
    const failed = { state: "failed" as const, needsWhiteEdge: true };
    expect(approvalBlockers({ option: failed, checked: 5, total: 5, alt: "x", hasDish: true })[0]).toMatch(/no saved copy/);
  });
});

describe("restaurant matching", () => {
  const presets = [
    { key: "chickfila", displayName: "Chick-fil-A Style" },
    { key: "mcdonalds", displayName: "McDonald's" },
  ];
  it("matches a typed chain to a preset by key or name", () => {
    expect(matchPreset(presets, "Chick-fil-A")?.key).toBe("chickfila");
    expect(matchPreset(presets, "mcdonalds")?.key).toBe("mcdonalds");
    expect(matchPreset(presets, "McDonald’s")?.key).toBe("mcdonalds");
    expect(matchPreset(presets, "Wendy's")).toBeUndefined();
    expect(matchPreset(presets, "")).toBeUndefined();
  });
});

describe("pendingOptions", () => {
  it("makes numbered placeholders", () => {
    const options = pendingOptions(4, true);
    expect(options.map((o) => o.label)).toEqual(["Option 1", "Option 2", "Option 3", "Option 4"]);
    expect(new Set(options.map((o) => o.id)).size).toBe(4);
  });
});
