import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { eatOutApi, type FastHack } from "@/lib/api";
import { resetCache } from "@/lib/store/resource";
import { HackDetailScreen } from "./HackDetailScreen";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => "/hack/bowl",
  useParams: () => ({ id: "bowl" }),
  useSearchParams: () => new URLSearchParams(),
}));

const desktop = vi.hoisted(() => ({ value: true }));
vi.mock("@/lib/hooks", async (actual) => ({
  ...(await actual<typeof import("@/lib/hooks")>()),
  useIsDesktop: () => desktop.value,
}));

const HACK: FastHack = {
  id: "bowl",
  title: "Burrito Bowl with extra chicken",
  restaurantName: "Chipotle",
  calories: 545,
  protein: 70,
  carbs: 40,
  fat: 15,
  goalTags: [],
  comparisonName: "Original Chicken Burrito Bowl",
  comparisonCalories: 800,
  comparisonProtein: 50,
};

const show = async (hack: FastHack) => {
  vi.spyOn(eatOutApi, "getFastHack").mockResolvedValue(hack);
  vi.spyOn(eatOutApi, "listFastHacks").mockResolvedValue({
    items: [hack, { id: "other", title: "Other hack", calories: 300, protein: 20 }],
    pagination: { page: 1, limit: 100, total: 2, totalPages: 1, hasNextPage: false },
  });
  render(<HackDetailScreen />);
  await screen.findByRole("heading", { name: hack.title });
};

describe("HackDetailScreen: How it compares", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    resetCache();
    desktop.value = true;
  });

  it("shows the phone's two comparison cards", async () => {
    desktop.value = false;
    await show(HACK);

    expect(screen.getByTestId("compare-headline")).toHaveTextContent("255kcal fewer");
    expect(screen.getByTestId("compare-usual")).toHaveTextContent("800kcal");
    expect(screen.getByTestId("compare-yours")).toHaveTextContent("545kcal");
  });

  it("compares the hack with the usual order", async () => {
    await show(HACK);

    const card = screen.getByRole("heading", { name: "How It Compares" }).closest("section")!;
    const [yours, usual] = within(card).getAllByRole("listitem");
    expect(yours).toHaveTextContent("545 kcal");
    expect(usual).toHaveTextContent("The Usual");
    expect(usual).toHaveTextContent("Original Chicken Burrito Bowl");
    expect(usual).toHaveTextContent("800 kcal");
    expect(usual).toHaveTextContent("50 g");
    expect(card).toHaveTextContent("\u2212255kcal");
    expect(card).toHaveTextContent("+20g");
  });

  it("leaves the comparison out when the usual order is not known", async () => {
    await show({ ...HACK, comparisonName: null, comparisonCalories: null, comparisonProtein: null });

    expect(screen.queryByRole("heading", { name: "How It Compares" })).not.toBeInTheDocument();
  });
});
