// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CreateEntry } from "./CreateEntry";
import { publishedCatalogTemplates } from "./catalogTemplates";

vi.mock("@/lib/nav", () => ({
  Link: ({ to, children, ...rest }: { to: string; children: React.ReactNode }) => (
    <a href={to} {...rest}>
      {children}
    </a>
  ),
}));

afterEach(cleanup);

const catalog = publishedCatalogTemplates(
  [
    { id: "r1", status: "PUBLISHED", title: "Smoky Black Bean Chili", description: "Hearty.", ingredients: ["black beans"] },
    { id: "r2", status: "DRAFT", title: "Unfinished Chili", description: "No." },
  ],
  "recipes",
);

function setup() {
  const onTemplate = vi.fn();
  const onStarter = vi.fn();
  const onChoose = vi.fn();
  render(<CreateEntry catalog={catalog} catalogStatus="ready" onChoose={onChoose} onTemplate={onTemplate} onStarter={onStarter} />);
  return { onTemplate, onStarter, onChoose };
}

describe("CreateEntry", () => {
  it("chooses a format", async () => {
    const { onChoose } = setup();
    await userEvent.click(screen.getByRole("button", { name: /Fast-Food Hack/ }));
    expect(onChoose).toHaveBeenCalledWith("fast-hacks");
  });

  it("finds a published card and hands back the source to copy", async () => {
    const { onTemplate } = setup();
    await userEvent.type(screen.getByRole("searchbox", { name: /search recipes and fast hacks/i }), "chili");
    expect(screen.getByRole("status")).toHaveTextContent("1 match");
    await userEvent.click(screen.getByRole("button", { name: "Use Smoky Black Bean Chili as a template" }));
    expect(onTemplate).toHaveBeenCalledWith(expect.objectContaining({ key: "recipes:r1" }));
    expect(screen.queryByText("Unfinished Chili")).toBeNull();
  });

  it("offers quick templates and an honest empty state", async () => {
    const { onStarter } = setup();
    await userEvent.type(screen.getByRole("searchbox"), "zzzz");
    expect(screen.getByRole("status")).toHaveTextContent("No matches");
    await userEvent.click(screen.getByRole("button", { name: /Red Lentil Soup/ }));
    expect(onStarter).toHaveBeenCalledWith(expect.objectContaining({ title: "Red Lentil Soup" }));
  });
});
