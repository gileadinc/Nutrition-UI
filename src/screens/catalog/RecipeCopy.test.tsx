import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { recipesApi, type Recipe } from "@/lib/api";
import { resetCache } from "@/lib/store/resource";
import { CustomRecipeEditorScreen } from "./CustomRecipeEditorScreen";
import { RecipeDetailScreen } from "./RecipeDetailScreen";

const push = vi.hoisted(() => vi.fn());
const params = vi.hoisted(() => ({ value: { id: "oats" } as { id?: string } }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: push, back: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => "/recipes/oats",
  useParams: () => params.value,
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/lib/store/gate", async (actual) => ({
  ...(await actual<typeof import("@/lib/store/gate")>()),
  useRequireAccount: () => () => true,
}));

const stored = () => JSON.parse(window.localStorage.getItem("forkthis.customRecipes") ?? "[]");

describe("Saving your own recipes", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    push.mockClear();
    resetCache();
    window.localStorage.clear();
    params.value = { id: "oats" };
  });

  it("makes a copy that keeps the servings, ingredients and steps", async () => {
    const recipe = {
      id: "oats",
      title: "Oat cups",
      servings: 4,
      ingredients: ["2 cups oats", "1 banana"],
      steps: ["Mix.", "Bake."],
    } as unknown as Recipe;
    vi.spyOn(recipesApi, "getRecipe").mockResolvedValue(recipe);
    vi.spyOn(recipesApi, "listRecipes").mockResolvedValue({
      items: [recipe],
      pagination: { page: 1, limit: 100, total: 1, totalPages: 1, hasNextPage: false },
    });
    render(<RecipeDetailScreen />);

    fireEvent.click((await screen.findAllByRole("button", { name: "Make my version" }))[0]);

    const [copy] = stored();
    expect(copy).toMatchObject({ title: "Oat cups", servings: 4, steps: ["Mix.", "Bake."] });
    expect(copy.ingredients).toHaveLength(2);
    expect(push.mock.calls[0][0]).toBe(`/recipes/mine/${copy.id}/edit`);
  });

  it("saves a new recipe after the four steps", async () => {
    params.value = {};
    render(<CustomRecipeEditorScreen />);
    const next = () => fireEvent.click(screen.getByRole("button", { name: "Continue" }));

    fireEvent.change(screen.getByLabelText("Recipe name"), { target: { value: "Test bowl" } });
    next();
    fireEvent.click(screen.getByRole("button", { name: "Paste a recipe" }));
    fireEvent.change(screen.getByRole("textbox", { name: "One ingredient per line" }), {
      target: { value: "200 g chicken breast" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Read ingredients" }));
    next();
    next();
    fireEvent.click(screen.getByRole("button", { name: "Save recipe" }));

    expect(stored()[0]).toMatchObject({ title: "Test bowl" });
    expect(stored()[0].ingredients).toHaveLength(1);
  });
});
