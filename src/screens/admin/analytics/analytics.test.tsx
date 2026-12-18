import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ContentItem, PageViews } from "@/lib/api/endpoints/adminAnalytics";
import { ContentLeaders, VisitDropCard } from "./Highlights";
import { CountColumns, countScale } from "./CountColumns";
import { largestDrop, leaderOf, restaurantLeader, strongestSaveRate } from "./highlightMetrics";
import { MissingSearches } from "./MissingSearches";
import { summarisePages } from "./pages";

vi.mock("next/navigation", () => ({
  usePathname: () => "/admin/content",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  useParams: () => ({}),
}));

const item = (id: string, kind: ContentItem["kind"], views: number): ContentItem =>
  ({ id, kind, title: id, views, saves: 0, allTimeViews: views }) as ContentItem;

describe("count columns", () => {
  it("uses five readable integer ticks and a true zero", () => {
    expect(countScale([0, 11, 18])).toEqual({ ceiling: 20, ticks: [20, 15, 10, 5, 0] });
    expect(countScale([0])).toEqual({ ceiling: 1, ticks: [1, 0] });
  });

  it("keeps a filtered chart on the unfiltered scale and labels zero values without false height", () => {
    const { container } = render(
      <CountColumns rows={[{ label: "Taco Bell", value: 0 }]} scaleRows={[{ label: "Other", value: 5 }]} label="Coverage" unit={{ singular: "fast hack", plural: "fast hacks" }} onSelect={() => {}} />,
    );
    const chart = screen.getByRole("list", { name: "Coverage" });
    expect(within(chart).getByRole("button", { name: "Taco Bell, 0 fast hacks" })).toBeInTheDocument();
    const column = container.querySelector("[data-count-column]") as HTMLElement;
    expect(column.style.height).toBe("0%");
    expect(column).toHaveAttribute("data-scale-maximum", "6");
  });

  it("marks the selected column with pressed state and a text cue", async () => {
    const onSelect = vi.fn();
    render(<CountColumns rows={[{ label: "A", value: 2 }, { label: "B", value: 1 }]} selected="A" label="L" unit={{ singular: "x", plural: "xs" }} onSelect={onSelect} />);
    expect(screen.getByRole("button", { name: "A, 2 xs" })).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(screen.getByRole("button", { name: "B, 1 x" }));
    expect(onSelect).toHaveBeenCalledWith({ label: "B", value: 1 });
  });
});

describe("highlights", () => {
  it("reports the previous-stage denominator behind the largest comparable drop", () => {
    const steps = [
      { label: "Signed up", count: 100 },
      { label: "Opened the app", count: 60 },
      { label: "Saved something", count: 4 },
    ];
    expect(largestDrop(steps)).toEqual({ from: "Opened the app", to: "Saved something", lost: 56, eligible: 60, pct: (56 / 60) * 100 });
    expect(largestDrop([{ label: "A", count: 4 }, { label: "B", count: 0 }])).toBeNull();
  });

  it("never names a leader with no opens and totals restaurants across their hacks", () => {
    expect(leaderOf([item("a", "recipe", 0)])).toBeNull();
    const hacks = [item("h1", "fast_hack", 3), item("h2", "fast_hack", 4), item("h3", "fast_hack", 5), item("h4", "fast_hack", 0)];
    const where: Record<string, string> = { h1: "Red Bird", h2: "Red Bird", h3: "Blue Bird", h4: "Gold Bird" };
    expect(restaurantLeader(hacks, (id) => where[id])).toEqual({ name: "Red Bird", views: 7 });
    expect(restaurantLeader(hacks, () => undefined)).toBeNull();
  });

  it("ignores types opened too few times when picking the strongest save rate", () => {
    expect(strongestSaveRate([{ label: "Recipes", views: 2, saves: 2 }, { label: "Fast hacks", views: 10, saves: 3 }])).toMatchObject({ label: "Fast hacks", pct: 30 });
    expect(strongestSaveRate([{ label: "Recipes", views: 2, saves: 2 }])).toBeNull();
  });

  it("shows the leader cards, a no-opens message and the drop denominator", () => {
    render(
      <>
        <ContentLeaders leaders={{ recipe: { id: "r1", title: "Soup", views: 9, kind: "recipe" }, hack: null, restaurant: { name: "Red Bird", views: 4 } }} restaurantReady />
        <VisitDropCard drop={{ from: "A", to: "B", lost: 3, eligible: 6, pct: 50 }} />
      </>,
    );
    expect(screen.getByRole("link", { name: "Soup" })).toBeInTheDocument();
    expect(within(screen.getByRole("region", { name: "Most opened fast hack" })).getByText("No opens in this period.")).toBeInTheDocument();
    expect(screen.getByText("4 opens of its fast hacks")).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Biggest drop-off" })).toHaveTextContent("3 of 6 people reaching “A” did not continue.");
  });
});

describe("page usage", () => {
  const view = (path: string, views: number, people: number, averageTimeSeconds: number | null): PageViews["items"][number] =>
    ({ path, views, people, share: 0, averageTimeSeconds }) as PageViews["items"][number];

  it("groups paths into the seven app pages, with LogThis! and zero rows, without adding people twice", () => {
    const rows = summarisePages([view("/fast-hacks", 10, 6, 30), view("/hack/abc", 4, 3, 60), view("/track", 2, 2, null)]);
    expect(rows).toHaveLength(7);
    expect(rows.find((r) => r.key === "hackthis")).toMatchObject({ visits: 14, people: 6 });
    expect(rows.find((r) => r.key === "logthis")).toMatchObject({ label: "LogThis!", visits: 2, averageSeconds: null });
    expect(rows.find((r) => r.key === "saved")).toMatchObject({ visits: 0, people: 0 });
    expect(rows.reduce((n, r) => n + r.timeShare, 0)).toBeCloseTo(100);
  });
});

describe("missing searches", () => {
  const terms = [{ term: "taco bell", count: 9 }, { term: "tacos", count: 3 }, { term: "pho", count: 1 }];

  it("plots the terms, filters them and offers a fast hack for the selected one", async () => {
    render(<MissingSearches terms={terms} />);
    expect(screen.getByRole("button", { name: "taco bell, 9 no-result searches" })).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(screen.getByRole("button", { name: "pho, 1 no-result search" }));
    expect(screen.getByRole("link", { name: "Create a fast hack for pho" })).toHaveAttribute("href", expect.stringContaining("title=pho"));
    await userEvent.type(screen.getByRole("searchbox", { name: "Filter missing searches" }), "tacos");
    expect(screen.queryByRole("button", { name: /pho/ })).not.toBeInTheDocument();
    await userEvent.type(screen.getByRole("searchbox", { name: "Filter missing searches" }), "zzz");
    expect(screen.getByText("No search terms match your filter.")).toBeInTheDocument();
  });

  it("says so when nothing went unanswered", () => {
    render(<MissingSearches terms={[]} />);
    expect(screen.getByText("No unanswered searches recorded for this period.")).toBeInTheDocument();
  });
});
