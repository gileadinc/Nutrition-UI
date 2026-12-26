import { cleanup, configure, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ImageStudioDrawer } from "./ImageStudioDrawer";

// The full suite runs these alongside many others; give slow machines room.
vi.setConfig({ testTimeout: 30_000 });
configure({ asyncUtilTimeout: 10_000 });

const images = vi.hoisted(() => ({
  getConfig: vi.fn(),
  preview: vi.fn(),
  approve: vi.fn(),
  chat: vi.fn(),
  getChatSession: vi.fn(),
}));
const admin = vi.hoisted(() => ({ list: vi.fn(), get: vi.fn() }));
vi.mock("@/lib/api/endpoints/adminImages", () => images);
vi.mock("@/lib/api/endpoints/admin", () => admin);
vi.mock("next/navigation", () => ({
  usePathname: () => "/admin/content",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  useParams: () => ({}),
}));

const preview = (n: number, qa: object = { whiteEdgeVerified: true, overallQaPass: true }) => ({
  urls: { hero: `https://img.test/hero-${n}.jpg`, feed: `https://img.test/feed-${n}.jpg` },
  stagingKeys: { hero: `staging/hero-${n}.jpg`, feed: `staging/feed-${n}.jpg` },
  qaMetrics: qa,
  usedModelKey: "test-model",
});

beforeEach(() => {
  images.getConfig.mockResolvedValue({
    config: {},
    models: [
      { key: "test-model", label: "Test model", configured: true },
      { key: "openai-image", label: "OpenAI Image", configured: true },
    ],
    restaurantPresets: [{ key: "chickfila", displayName: "Chick-fil-A Style", defaultCameraAngle: "eye_level_0deg" }],
  });
  admin.list.mockResolvedValue({ items: [], pagination: { page: 1, limit: 100, total: 0, totalPages: 1, hasNextPage: false } });
  admin.get.mockResolvedValue({ id: "r1", imageUrl: "https://cdn.test/final.jpg" });
});
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
  localStorage.clear(); // the dish list is cached there
});

async function ask(text: string) {
  const user = userEvent.setup();
  const box = screen.getByRole("textbox", { name: /describe the dish/i });
  await user.clear(box);
  await user.type(box, text);
  await user.click(screen.getByRole("button", { name: /generate 4/i }));
  return user;
}

describe("ImageStudioDrawer", () => {
  it("renders nothing while closed", () => {
    render(<ImageStudioDrawer open={false} onClose={() => {}} />);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("starts on the OpenAI model, and picks the dish by typing its name", async () => {
    admin.list.mockImplementation(async (kind: string) => ({
      items: kind === "recipes" ? [{ id: "r1", title: "Lentil soup" }] : [],
      pagination: { page: 1, limit: 100, total: 1, totalPages: 1, hasNextPage: false },
    }));
    images.preview.mockResolvedValue(preview(1));
    render(<ImageStudioDrawer open onClose={() => {}} />);
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: /model and studio options/i }));
    await waitFor(() => expect(screen.getByRole("combobox", { name: /^model/i })).toHaveValue("openai-image"));

    const box = screen.getByRole("combobox", { name: /dish this photo is for/i });
    await waitFor(() => expect(box).toHaveAttribute("placeholder", expect.stringMatching(/^Type/)));
    await user.click(box);
    expect(screen.queryByRole("option", { name: /lentil/i })).toBeNull();
    await user.type(box, "lent");
    await user.click(screen.getByRole("option", { name: /lentil soup/i }));
    expect(box).toHaveValue("Lentil soup · Recipe");

    await ask("Tomato lentil soup — lentils and carrots");
    await waitFor(() => expect(images.preview).toHaveBeenCalled());
    expect(images.preview.mock.calls[0][0]).toMatchObject({ modelKey: "openai-image", entityId: "r1" });
  });

  it("asks one clarifying question before spending a generation", async () => {
    render(<ImageStudioDrawer open onClose={() => {}} seed={{ title: "", kind: "recipe" }} />);
    await ask("Chicken — chopped chicken, carrots");
    expect(await screen.findByText(/How is it served/)).toBeInTheDocument();
    expect(images.preview).not.toHaveBeenCalled();
  });

  it("makes four options with the locked camera and unbranded packaging, and retries just the one that failed", async () => {
    images.preview
      .mockResolvedValueOnce(preview(1))
      .mockRejectedValueOnce(new Error("Model overloaded"))
      .mockResolvedValueOnce(preview(3))
      .mockResolvedValueOnce(preview(4));
    render(<ImageStudioDrawer open onClose={() => {}} seed={{ title: "", kind: "fast_hack" }} />);
    await ask("Crispy chicken sandwich — lettuce, pickles");

    expect(await screen.findByText("Model overloaded")).toBeInTheDocument();
    expect(images.preview).toHaveBeenCalledTimes(4);
    const first = images.preview.mock.calls[0][0];
    expect(first).toMatchObject({ cameraAngle: "eye_level_0deg", entityType: "fast_hack", assetType: "fast_hack", title: "Crispy chicken sandwich" });
    expect(first.customPrompt).toMatch(/completely blank: no logo/);
    expect(new Set(images.preview.mock.calls.map((c) => c[0].customPrompt)).size).toBe(4);

    images.preview.mockResolvedValueOnce(preview(2));
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: /retry option 2/i }));
    await waitFor(() => expect(images.preview).toHaveBeenCalledTimes(5));
    await waitFor(() => expect(screen.queryByText("Model overloaded")).toBeNull());
    expect(screen.getAllByRole("button", { name: /^Select Option/ })).toHaveLength(4);
  });

  it("won't approve an image whose outer edge failed the white check", async () => {
    images.preview.mockResolvedValue(preview(1, { whiteEdgeVerified: false, overallQaPass: false }));
    render(<ImageStudioDrawer open onClose={() => {}} seed={{ title: "Lentil soup", kind: "recipe", entityId: "r1" }} />);
    const user = await ask("Tomato lentil soup — lentils and carrots");
    await user.click((await screen.findAllByRole("button", { name: /^Select Option 1/ }))[0]);

    const panel = await screen.findByRole("complementary", { name: /selected image/i });
    expect(within(panel).getByText(/Outer white edge failed/)).toBeInTheDocument();
    for (const box of within(panel).getAllByRole("checkbox")) await user.click(box);
    await user.type(within(panel).getByRole("textbox", { name: /alt text/i }), "Soup");
    expect(within(panel).getByRole("button", { name: /approve/i })).toBeDisabled();
    expect(images.approve).not.toHaveBeenCalled();
  });

  it("approves a passing image for the seeded dish and hands the saved photo back", async () => {
    images.preview.mockResolvedValue(preview(1));
    images.approve.mockResolvedValue({});
    const onUse = vi.fn();
    const onClose = vi.fn();
    render(<ImageStudioDrawer open onClose={onClose} onUsePhoto={onUse} seed={{ title: "Lentil soup", kind: "recipe", entityId: "r1" }} />);
    const user = await ask("Tomato lentil soup — lentils and carrots");
    await user.click((await screen.findAllByRole("button", { name: /^Select Option 1/ }))[0]);

    const panel = await screen.findByRole("complementary", { name: /selected image/i });
    for (const box of within(panel).getAllByRole("checkbox")) await user.click(box);
    await user.type(within(panel).getByRole("textbox", { name: /alt text/i }), "Tomato lentil soup");
    await user.click(within(panel).getByRole("button", { name: /approve/i }));

    await waitFor(() => expect(images.approve).toHaveBeenCalledWith([{ entityType: "recipe", entityId: "r1", stagingKeys: expect.objectContaining({ hero: expect.stringContaining("staging/hero") }) }]));
    await waitFor(() => expect(onUse).toHaveBeenCalledWith({ imageUrl: "https://cdn.test/final.jpg", filename: expect.any(String) }));
    expect(onClose).toHaveBeenCalled();
  });

  it("sends the chosen options with a conversation turn and shows a reply that has no image", async () => {
    images.chat.mockResolvedValue({ sessionId: "s1", turnIndex: 0, assistantReply: "Which sauce do you mean?" });
    render(<ImageStudioDrawer open onClose={() => {}} seed={{ title: "Lentil soup", kind: "recipe", entityId: "r1" }} />);
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: /model and studio options/i }));
    await user.click(screen.getByRole("radio", { name: /Conversation/ }));
    await user.selectOptions(screen.getByLabelText("Each change"), "edit");
    await user.selectOptions(screen.getByLabelText("Shape"), "4:5");
    await user.selectOptions(screen.getByLabelText(/^Camera angle/), "overhead_90deg");
    const box = screen.getByRole("textbox", { name: "Ask for a change" });
    await user.clear(box);
    await user.type(box, "Add the sauce{Enter}");

    expect(images.chat).toHaveBeenCalledWith(
      expect.objectContaining({ message: "Add the sauce", entityId: "r1", assetType: "dish_hero", mode: "edit", aspectRatio: "4:5", cameraAngle: "overhead_90deg" }),
    );
    expect(await screen.findByText("Which sauce do you mean?")).toBeInTheDocument();
    expect(screen.queryByText("No image came back for this turn.")).toBeNull();
  });

  it("opens an image, confirms it and refines it in the preview chat", async () => {
    images.preview.mockResolvedValue(preview(1));
    render(<ImageStudioDrawer open onClose={() => {}} seed={{ title: "Lentil soup", kind: "recipe", entityId: "r1" }} />);
    const user = await ask("Tomato lentil soup — lentils and carrots");
    await user.click((await screen.findAllByRole("button", { name: "Expand Option 1" }))[0]);

    const viewer = within(screen.getByRole("dialog", { name: /Option 1/ }));
    await user.click(viewer.getByRole("button", { name: "Confirm selection" }));
    await user.click(viewer.getByRole("button", { name: "Edit image" }));
    images.preview.mockResolvedValueOnce(preview(9));
    await user.type(viewer.getByRole("textbox", { name: "Refine photo" }), "Brighter{Enter}");

    await waitFor(() => expect(images.preview).toHaveBeenLastCalledWith(expect.objectContaining({ customPrompt: "Brighter", sourceStagingKey: "staging/hero-1.jpg" })));
    const log = within(screen.getByRole("log", { name: "Edit conversation" }));
    expect(await log.findByText("Here’s the updated image")).toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("log", { name: "Edit conversation" })).toBeNull();
    expect(screen.getByRole("dialog", { name: "Image Studio" })).toBeInTheDocument();
  });
});
