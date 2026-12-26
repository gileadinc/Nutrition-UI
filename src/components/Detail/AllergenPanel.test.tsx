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
    expect(screen.getByText("Contains: Milk, Wheat")).toBeInTheDocument();
    expect(screen.getByRole("note")).toHaveTextContent(/allergy in your profile.+May contain: Egg/);
  });

  it("marks unreviewed allergens as not verified", () => {
    render(
      <AllergenPanel
        allergens={{ status: "needs_review", contains: ["tree_nut"], mayContain: ["egg"] }}
        userAllergies={[]}
      />,
    );
    expect(screen.getByText("Contains: Tree nuts")).toBeInTheDocument();
    expect(screen.getByRole("note")).toHaveTextContent("May contain: Egg");
    expect(screen.getByRole("note")).toHaveTextContent("Not yet checked by our team.");
  });

  it("warns about what the server says conflicts with the person's profile", () => {
    render(<AllergenPanel allergens={null} userAllergies={[]} conflicts={["dairy"]} />);
    expect(screen.getByRole("note")).toHaveTextContent("Conflicts with your allergies or diet: dairy");
  });

  it.each([null, { status: "unknown" as const, contains: [], mayContain: [] }])(
    "never reads as allergen-free without data",
    (allergens) => {
      render(<AllergenPanel allergens={allergens} userAllergies={["Dairy"]} />);
      expect(screen.getByRole("note")).toHaveTextContent("Don’t assume it is allergen-free");
    },
  );
});
