import { cleanup, configure, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LibraryView } from "./LibraryView";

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

const page = (items: object[]) => ({ items, pagination: { page: 1, limit: 100, total: items.length, totalPages: 1, hasNextPage: false } });

beforeEach(() => {
  window.localStorage.setItem(
    "forkthis.admin.library",
    JSON.stringify({
      images: [
        { id: "a", source: "uploaded", src: "data:image/jpeg;base64,AA", alt: "A bowl of rice", title: "rice.jpg", createdAt: 10 },
        { id: "b", source: "generated", src: "data:image/jpeg;base64,BB", alt: "A burger", title: "burger", createdAt: 20 },
      ],
      links: {},
    }),
  );
  admin.list.mockImplementation((kind: string) =>
    Promise.resolve(kind === "recipes" ? page([{ id: "r1", title: "Salmon", imageUrl: "https://cdn.test/salmon.jpg" }]) : page([])),
  );
});
afterEach(() => {
  cleanup();
  window.localStorage.clear();
  vi.resetAllMocks();
});

describe("LibraryView", () => {
  it("lists saved photos and the pictures on catalogue items, and filters them", async () => {
    const user = userEvent.setup();
    render(<LibraryView open onClose={() => {}} />);
    const list = await screen.findByRole("list", { name: "Photos" });
    expect(await within(list).findAllByRole("listitem")).toHaveLength(3);

    await user.type(screen.getByRole("searchbox", { name: /search photos/i }), "burger");
    expect(within(screen.getByRole("list", { name: "Photos" })).getAllByRole("listitem")).toHaveLength(1);

    await user.clear(screen.getByRole("searchbox", { name: /search photos/i }));
    await user.click(screen.getByRole("button", { name: /^Recipes/ }));
    expect(within(screen.getByRole("list", { name: "Photos" })).getAllByRole("listitem")).toHaveLength(1);
  });

  it("hands the chosen photo back and closes", async () => {
    const onUse = vi.fn();
    const onClose = vi.fn();
    const user = userEvent.setup();
    render(<LibraryView open onClose={onClose} onUsePhoto={onUse} />);
    await user.click(await screen.findByRole("button", { name: /use photo: burger/i }));
    expect(onUse).toHaveBeenCalledWith({ imageUrl: "data:image/jpeg;base64,BB", filename: "burger" });
    expect(onClose).toHaveBeenCalled();
  });

  it("rejects an upload that isn't an image", async () => {
    const user = userEvent.setup({ applyAccept: false });
    render(<LibraryView open onClose={() => {}} />);
    await user.click(await screen.findByRole("button", { name: /^upload$/i }));
    const input = screen.getByLabelText("Choose an image file") as HTMLInputElement;
    await user.upload(input, new File(["hi"], "notes.txt", { type: "text/plain" }));
    expect((await screen.findByRole("alert")).textContent).toMatch(/Use a JPEG, PNG or WebP image/);
    expect(screen.getByRole("button", { name: /save to library/i })).toBeDisabled();
  });
});
