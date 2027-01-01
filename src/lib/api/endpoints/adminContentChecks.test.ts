import { afterEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "../client";
import { saveAllergens } from "./adminContentChecks";

describe("saveAllergens", () => {
  afterEach(() => vi.restoreAllMocks());
  const body = { status: "verified" as const, contains: ["milk" as const], mayContain: [] };

  it("sends the item in a list, marked as an admin's edit", async () => {
    const patch = vi.spyOn(apiClient, "patch").mockResolvedValue({ results: [{ result: "updated" }] });
    await saveAllergens("fast-hacks", "h1", body);
    expect(patch).toHaveBeenCalledWith(
      "/api/admin/allergens",
      { items: [{ type: "fast_hack", id: "h1", source: "admin", ...body }], overwriteVerified: true },
      expect.anything(),
    );
  });

  it("fails when the server answers but saved nothing", async () => {
    vi.spyOn(apiClient, "patch").mockResolvedValue({ results: [{ result: "not_found" }] });
    await expect(saveAllergens("recipes", "gone", body)).rejects.toThrow(/nothing was saved/i);
  });
});
