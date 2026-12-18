import { describe, expect, it } from "vitest";
import { buildTiles, filterTiles } from "./libraryTiles";

const library = {
  images: [
    { id: "a", source: "uploaded" as const, src: "data:image/jpeg;base64,AA", alt: "Bowl", title: "bowl.jpg", createdAt: 2 },
    { id: "b", source: "generated" as const, src: "data:image/jpeg;base64,BB", alt: "Wrap", title: "wrap", createdAt: 5 },
  ],
  links: { "fast-hacks:f1": "b" },
};
const catalogue = [
  { kind: "fast-hacks" as const, name: "Spicy wrap", item: { id: "f1" } },
  { kind: "recipes" as const, name: "Salmon", item: { id: "r1", imageUrl: "https://cdn.example/salmon.jpg", updatedAt: "1970-01-01T00:00:00.003Z" } },
  { kind: "recipes" as const, name: "No photo", item: { id: "r2" } },
];

describe("library tiles", () => {
  const tiles = buildTiles(library, catalogue);

  it("combines saved images with pictures already on catalogue items", () => {
    expect(tiles.map((t) => t.id)).toEqual(["a", "b", "catalogue:recipes:r1"]);
    expect(tiles.find((t) => t.id === "catalogue:recipes:r1")).toMatchObject({ origin: "catalogue", bucket: "recipe", local: false });
  });

  it("puts an attached image in its dish's bucket and the rest in the general library", () => {
    expect(tiles.find((t) => t.id === "b")).toMatchObject({ bucket: "fast_hack", uses: [{ name: "Spicy wrap" }] });
    expect(tiles.find((t) => t.id === "a")).toMatchObject({ bucket: "library", uses: [] });
  });

  it("filters by bucket and search, newest first", () => {
    expect(filterTiles(tiles, { bucket: "fast_hack", query: "", newest: true }).map((t) => t.id)).toEqual(["b"]);
    expect(filterTiles(tiles, { bucket: "all", query: "spicy", newest: true }).map((t) => t.id)).toEqual(["b"]);
    expect(filterTiles(tiles, { bucket: "all", query: "", newest: true })[0].id).toBe("b");
    expect(filterTiles(tiles, { bucket: "all", query: "", newest: false })[0].id).toBe("a");
  });
});
