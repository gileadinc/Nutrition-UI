import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AllergenPanel } from "./AllergenPanel";

describe("AllergenPanel", () => {
  it("states verified allergens as fact", () => {
    render(
      <AllergenPanel
        allergens={{ status: "verified", contains: ["milk", "wheat"], mayContain: ["egg"] }}
        userAllergies={["Dairy"]}
      />,
    );
    expect(screen.getByText("Contains milk, wheat")).toBeInTheDocument();
    expect(screen.getByRole("note")).toHaveTextContent(/allergy in your profile.+May contain egg/);
  });

  it("marks unreviewed allergens as not verified", () => {
    render(
      <AllergenPanel
        allergens={{ status: "needs_review", contains: ["tree_nut"], mayContain: ["egg"] }}
        userAllergies={[]}
      />,
    );
    expect(screen.getByText("May contain tree nuts, egg")).toBeInTheDocument();
    expect(screen.getByRole("note")).toHaveTextContent("Not verified");
  });

  it.each([null, { status: "unknown" as const, contains: [], mayContain: [] }])(
    "never reads as allergen-free without data",
    (allergens) => {
      render(<AllergenPanel allergens={allergens} userAllergies={["Dairy"]} />);
      expect(screen.getByRole("note")).toHaveTextContent("Don’t assume it is allergen-free");
    },
  );
});
