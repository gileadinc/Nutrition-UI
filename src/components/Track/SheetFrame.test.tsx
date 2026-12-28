import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { SheetFrame } from "./LogSheet";

afterEach(cleanup);

function Form() {
  const [value, setValue] = useState("");
  // A new onClose on every render, as the recipe editor passes.
  return (
    <SheetFrame labelledBy="t" onClose={() => value}>
      <h1 id="t">Sheet</h1>
      <textarea aria-label="Step 1" value={value} onChange={(e) => setValue(e.target.value)} />
    </SheetFrame>
  );
}

describe("SheetFrame", () => {
  it("leaves focus in a field while its owner re-renders", async () => {
    render(<Form />);
    const box = screen.getByRole("textbox", { name: "Step 1" });
    await userEvent.type(box, "Bake for 12 minutes");
    expect(box).toHaveValue("Bake for 12 minutes");
    expect(box).toHaveFocus();
  });
});
