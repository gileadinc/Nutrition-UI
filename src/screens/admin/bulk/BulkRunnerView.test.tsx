import { cleanup, configure, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BulkRunnerView } from "./BulkRunnerView";

// The full suite runs these alongside many others; give slow machines room.
vi.setConfig({ testTimeout: 30_000 });
configure({ asyncUtilTimeout: 10_000 });

const images = vi.hoisted(() => ({ getConfig: vi.fn(), preview: vi.fn(), approve: vi.fn(), chat: vi.fn(), getChatSession: vi.fn() }));
const admin = vi.hoisted(() => ({ list: vi.fn(), get: vi.fn() }));
vi.mock("@/lib/api/endpoints/adminImages", () => images);
vi.mock("@/lib/api/endpoints/admin", () => admin);
vi.mock("next/navigation", () => ({
  usePathname: () => "/admin/content",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  useParams: () => ({}),
}));

const CSV = [
  "item_name,category,visual_description,dish_type,camera_angle",
  'Crispy Chicken Sandwich,Chick-fil-A,"Toasted bun, chicken breast, pickles",fast_hack,eye_level_0deg',
  "Mystery Dish,Nowhere,short,fast_hack,",
].join("\n");

beforeEach(() => {
  images.getConfig.mockResolvedValue({
    config: {},
    models: [],
    restaurantPresets: [{ key: "chickfila", displayName: "Chick-fil-A Style", defaultCameraAngle: "eye_level_0deg" }],
  });
  admin.list.mockResolvedValue({ items: [], pagination: { page: 1, limit: 100, total: 0, totalPages: 1, hasNextPage: false } });
});
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

describe("BulkRunnerView", () => {
  it("sorts a CSV into rows to review and rows that are ready, and generates only the ready ones after confirmation", async () => {
    images.preview.mockResolvedValue({
      urls: { hero: "https://img.test/hero.jpg" },
      stagingKeys: { hero: "staging/hero.jpg" },
      qaMetrics: { whiteEdgeVerified: true },
    });
    const user = userEvent.setup();
    render(<BulkRunnerView open onClose={() => {}} />);

    await user.upload(screen.getByLabelText("Choose a menu file"), new File([CSV], "menu.csv", { type: "text/csv" }));
    const review = await screen.findByRole("region", { name: /needs review/i });
    const ready = screen.getByRole("region", { name: /^ready/i });
    expect(within(review).getByText("Mystery Dish")).toBeInTheDocument();
    expect(within(ready).getByText("Crispy Chicken Sandwich")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /generate ready \(1\)/i }));
    expect(images.preview).not.toHaveBeenCalled();
    expect(screen.getByText(/1 paid generation/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /^generate 1$/i }));

    await waitFor(() => expect(images.preview).toHaveBeenCalledTimes(1));
    expect(images.preview.mock.calls[0][0]).toMatchObject({ entityType: "fast_hack", cameraAngle: "eye_level_0deg", restaurantKey: "chickfila", title: "Crispy Chicken Sandwich" });
    expect(await screen.findByRole("button", { name: /review & approve/i })).toBeInTheDocument();
  });

  it("explains a file it can't use", async () => {
    const user = userEvent.setup();
    render(<BulkRunnerView open onClose={() => {}} />);
    await user.upload(screen.getByLabelText("Choose a menu file"), new File(["foo,bar\n1,2"], "bad.csv", { type: "text/csv" }));
    expect(await screen.findByText(/No item_name/)).toBeInTheDocument();
  });
});
