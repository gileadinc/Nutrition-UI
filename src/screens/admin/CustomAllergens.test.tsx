import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { adminChecksApi } from "@/lib/api";
import { CustomAllergens } from "./CustomAllergens";

describe("custom allergens", () => {
  it("removes a name only after confirming", async () => {
    vi.spyOn(adminChecksApi, "customAllergens").mockResolvedValue([{ id: "a1", name: "Lupin" }]);
    const remove = vi.spyOn(adminChecksApi, "removeCustomAllergen").mockResolvedValue(undefined);
    const user = userEvent.setup();
    render(<CustomAllergens />);

    await user.click(await screen.findByRole("button", { name: "Remove Lupin" }));
    expect(remove).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Remove" }));
    expect(remove).toHaveBeenCalledWith("a1");
  });
});
