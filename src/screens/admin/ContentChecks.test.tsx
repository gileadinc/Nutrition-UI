import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { adminApi, adminChecksApi } from "@/lib/api";
import { ContentChecks } from "./ContentChecks";

const recipe = { id: "r1", title: "Ambrosia Salad", steps: ["Mix the fruit.", "Chill."], stepsStatus: "needs_review", stepsReview: { notes: "Protein powder is not listed." } };
const page = (items: unknown[]) => ({ items, pagination: { page: 1, limit: 20, total: items.length, totalPages: 1 } });

describe("recipe steps review", () => {
  beforeEach(() => {
    vi.spyOn(adminChecksApi, "coverage").mockResolvedValue({});
    vi.spyOn(adminChecksApi, "needingAllergenReview").mockResolvedValue(page([]) as never);
    vi.spyOn(adminChecksApi, "hacksByStepStatus").mockResolvedValue(page([]) as never);
    vi.spyOn(adminChecksApi, "recipesByStepStatus").mockResolvedValue(page([{ id: "r1", title: "Ambrosia Salad" }]) as never);
    vi.spyOn(adminApi, "get").mockResolvedValue(recipe as never);
  });

  async function open() {
    const user = userEvent.setup();
    render(<ContentChecks />);
    await user.click(await screen.findByRole("button", { name: "Review Ambrosia Salad" }));
    return { user, dialog: within(await screen.findByRole("dialog")) };
  }

  it("shows the notes and approves without resending untouched steps", async () => {
    const update = vi.spyOn(adminApi, "update").mockResolvedValue(recipe as never);
    const { user, dialog } = await open();
    expect(await dialog.findByText(/Protein powder is not listed/)).toBeInTheDocument();
    await user.click(dialog.getByRole("button", { name: "Approve steps" }));
    expect(update).toHaveBeenCalledWith("recipes", "r1", { stepsStatus: "approved" });
  });

  it("loads the whole item before allergens can be verified", async () => {
    vi.spyOn(adminChecksApi, "needingAllergenReview").mockResolvedValue(page([{ id: "h1", title: "Protein Bowl" }]) as never);
    vi.spyOn(adminApi, "get").mockResolvedValue({ id: "h1", allergens: { status: "needs_review", contains: ["milk"], mayContain: [] } } as never);
    const verify = vi.spyOn(adminChecksApi, "saveAllergens").mockResolvedValue({});
    const user = userEvent.setup();
    render(<ContentChecks />);
    await user.click(await screen.findByRole("button", { name: "Review Protein Bowl" }));
    await user.click(await screen.findByRole("button", { name: "Verify" }));
    expect(verify).toHaveBeenCalledWith("recipes", "h1", expect.objectContaining({ status: "verified", contains: ["milk"] }));
  });

  it("undoes one recipe's AI steps only after confirming", async () => {
    const undo = vi.spyOn(adminChecksApi, "undoRecipeSteps").mockResolvedValue({});
    const { user, dialog } = await open();
    await user.click(await dialog.findByRole("button", { name: "Undo AI steps" }));
    expect(undo).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Undo steps" }));
    expect(undo).toHaveBeenCalledWith({ ids: ["r1"], dryRun: false });
  });

  it("previews the bulk undo without saving", async () => {
    const undo = vi.spyOn(adminChecksApi, "undoRecipeSteps").mockResolvedValue({});
    const user = userEvent.setup();
    render(<ContentChecks />);
    await user.click(screen.getByRole("button", { name: "Preview undo" }));
    expect(undo).toHaveBeenCalledWith({ dryRun: true });
  });

  it("sends the steps when they were edited", async () => {
    const update = vi.spyOn(adminApi, "update").mockResolvedValue(recipe as never);
    const { user, dialog } = await open();
    await user.type(await dialog.findByLabelText(/Preparation steps/), "\nServe cold.");
    await user.click(dialog.getByRole("button", { name: "Approve steps" }));
    expect(update).toHaveBeenCalledWith("recipes", "r1", { stepsStatus: "approved", steps: ["Mix the fruit.", "Chill.", "Serve cold."] });
  });
});
