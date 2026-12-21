import { describe, expect, it } from "vitest";
import { checkRow, parseCsv, prioritize, rowsFromCsv, runPool, sampleCsv } from "./bulkRows";

const presets = [
  { key: "chickfila", displayName: "Chick-fil-A Style", defaultCameraAngle: "eye_level_0deg" },
  { key: "chipotle", displayName: "Chipotle Style", defaultCameraAngle: "overhead_90deg" },
];

describe("parseCsv", () => {
  it("keeps commas, quotes and line breaks inside quoted cells", () => {
    const table = parseCsv('a,b\r\n"x, y","say ""hi"""\n"line\nbreak",z\n\n');
    expect(table).toEqual([
      ["a", "b"],
      ["x, y", 'say "hi"'],
      ["line\nbreak", "z"],
    ]);
  });
});

describe("rowsFromCsv", () => {
  it("reads the sample file", () => {
    const { rows, error } = rowsFromCsv(sampleCsv(), "fast_hack");
    expect(error).toBeUndefined();
    expect(rows).toHaveLength(3);
    expect(rows[0]).toMatchObject({ name: "Crispy Chicken Sandwich", chain: "Chick-fil-A", kind: "fast_hack", angle: "eye_level_0deg" });
    expect(rows[2]).toMatchObject({ kind: "recipe", chain: "" });
  });

  it("explains a file without a name column or rows", () => {
    expect(rowsFromCsv("foo,bar\n1,2", "recipe").error).toMatch(/item_name/);
    expect(rowsFromCsv("item_name", "recipe").error).toMatch(/no data rows/);
  });

  it("caps the run and says so", () => {
    const big = ["item_name", ...Array.from({ length: 130 }, (_, i) => `Dish ${i}`)].join("\n");
    const out = rowsFromCsv(big, "recipe");
    expect(out.rows).toHaveLength(100);
    expect(out.truncated).toBe(true);
  });
});

describe("checkRow", () => {
  const base = { name: "Crispy Chicken Sandwich", chain: "Chick-fil-A", details: "Toasted bun, chicken, pickles", kind: "fast_hack" as const };

  it("is ready when the restaurant, details and camera are known", () => {
    const check = checkRow(base, presets);
    expect(check.level).toBe("ready");
    expect(check.score).toBe(100);
    expect(check.preset?.key).toBe("chickfila");
  });

  it("asks for a restaurant the studio knows", () => {
    const check = checkRow({ ...base, chain: "Nowhere Burger" }, presets);
    expect(check.level).toBe("review");
    expect(check.guidance).toMatch(/Nowhere Burger/);
  });

  it("asks for a camera when neither the dish nor the preset decides it", () => {
    const check = checkRow({ name: "Spicy deluxe", chain: "", details: "Chicken, slaw, sauce on a bun", kind: "recipe" }, presets);
    expect(check.level).toBe("review");
    expect(check.guidance).toMatch(/camera angle/);
    expect(checkRow({ name: "Spicy deluxe", chain: "", details: "Chicken, slaw, sauce on a bun", kind: "recipe", angle: "eye_level_0deg" }, presets).level).toBe("ready");
  });

  it("needs details for a generic custom dish", () => {
    expect(checkRow({ name: "Custom bowl", chain: "", details: "", kind: "recipe" }, presets).guidance).toMatch(/visible/);
  });
});

describe("prioritize and runPool", () => {
  it("puts rows with the biggest gaps first", () => {
    const rows = [{ n: 1, s: 100 }, { n: 2, s: 40 }, { n: 3, s: 70 }];
    expect(prioritize(rows, (r) => r.s).map((r) => r.n)).toEqual([2, 3, 1]);
  });

  it("never runs more than the limit at once, and stops when asked", async () => {
    let live = 0;
    let peak = 0;
    const seen: number[] = [];
    let stop = false;
    await runPool(
      [1, 2, 3, 4, 5, 6],
      2,
      async (n) => {
        live++;
        peak = Math.max(peak, live);
        await new Promise((r) => setTimeout(r, 5));
        seen.push(n);
        if (n === 3) stop = true;
        live--;
      },
      () => stop,
    );
    expect(peak).toBeLessThanOrEqual(2);
    expect(seen.length).toBeLessThan(6);
    expect(seen).toContain(1);
  });
});
