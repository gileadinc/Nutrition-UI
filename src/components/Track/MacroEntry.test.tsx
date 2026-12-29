import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { DirectMacros } from "./MacroEntry";

vi.mock("@/lib/store", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/store")>()),
  useRequireAccount: () => () => true,
  useTrackingActions: () => ({ log: vi.fn(), remove: vi.fn() }),
}));
vi.mock("@/lib/track", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/track")>()),
  useTrackDays: () => ({ days: [] }),
}));

describe("DirectMacros", () => {
  it("leaves an untouched macro unknown instead of assuming zero", async () => {
    const user = userEvent.setup();
    render(<DirectMacros initialMeal={null} report={() => {}} />);

    await user.type(screen.getByLabelText(/food name/i), "Test meal");
    await user.type(screen.getByLabelText(/protein/i), "10");
    // Carbs and fat are left blank on purpose.

    // With only one of the three macros known, there's nothing to derive a calorie total from:
    // the form must not silently treat the blank fields as 0 and compute 40 kcal from protein alone.
    expect(screen.queryByText(/calories from macros/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/40\s*kcal/)).not.toBeInTheDocument();

    // Instead it asks for the total directly, and submitting isn't enabled until that's given too.
    const totalCalories = screen.getByLabelText(/total calories/i);
    expect(totalCalories).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /log macros/i })).toBeDisabled();

    await user.type(totalCalories, "136");
    expect(screen.getByRole("button", { name: /log macros/i })).toBeEnabled();
  });

  it("derives calories once all three macros are entered", async () => {
    const user = userEvent.setup();
    render(<DirectMacros initialMeal={null} report={() => {}} />);

    await user.type(screen.getByLabelText(/food name/i), "Test meal");
    await user.type(screen.getByLabelText(/protein/i), "10");
    await user.type(screen.getByLabelText(/carbs/i), "15");
    await user.type(screen.getByLabelText(/^fat/i), "4");

    expect(screen.getByText(/calories from macros/i)).toBeInTheDocument();
    expect(screen.getAllByText(/136/).length).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: /log macros/i })).toBeEnabled();
  });
});
