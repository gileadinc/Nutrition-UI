import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { isAdmin } from "@/lib/auth/claims";
import type { AuthSession } from "@/lib/auth/session";
import { ContentEditor } from "./ContentEditor";
import { buildPayload, contentType, toFormValues } from "./contentTypes";
import { ImagesScreen } from "./ImagesScreen";

const api = vi.hoisted(() => ({
  list: vi.fn(),
  get: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  remove: vi.fn(),
  publish: vi.fn(),
}));
vi.mock("@/lib/api/endpoints/admin", () => api);
vi.mock("next/navigation", () => ({
  usePathname: () => "/admin/images",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  useParams: () => ({}),
}));

afterEach(() => vi.resetAllMocks());

const recipes = contentType("recipes");

function sessionWith(claims: object): AuthSession {
  return {
    accessToken: "a",
    idToken: `h.${btoa(JSON.stringify(claims))}.s`,
    refreshToken: null,
    email: null,
    userId: null,
    expiresAt: null,
  };
}

describe("isAdmin", () => {
  it("requires the Cognito admin group", () => {
    expect(isAdmin(sessionWith({ "cognito:groups": ["admin"] }))).toBe(true);
    expect(isAdmin(sessionWith({ "cognito:groups": ["users"] }))).toBe(false);
    expect(isAdmin(sessionWith({}))).toBe(false);
  });
});

describe("buildPayload", () => {
  const item = { id: "1", title: "Soup", description: "Warm", calories: 200, steps: ["Boil"] };

  it("sends only changed fields when editing", () => {
    const initial = toFormValues(recipes, item);
    const values = { ...initial, calories: "250", steps: "Chop\n\nBoil" };
    expect(buildPayload(recipes, values, initial)).toEqual({
      payload: { calories: 250, steps: ["Chop", "Boil"] },
      error: null,
    });
  });

  it("rejects missing required fields and bad numbers", () => {
    const blank = toFormValues(recipes, null);
    expect(buildPayload(recipes, blank, null).error).toBe("Title is required.");
    const bad = { ...blank, title: "A", description: "B", calories: "lots" };
    expect(buildPayload(recipes, bad, null).error).toBe("Calories must be a number.");
  });
});

describe("ContentEditor", () => {
  it("blocks status changes while there are unsaved edits", async () => {
    api.get.mockResolvedValue({ id: "1", title: "Soup", description: "Warm", status: "DRAFT" });
    api.publish.mockResolvedValue({});
    const user = userEvent.setup();
    render(<ContentEditor type={recipes} id="1" onClose={vi.fn()} onChanged={vi.fn()} />);

    await user.selectOptions(await screen.findByLabelText("New status"), "APPROVED");
    const update = screen.getByRole("button", { name: "Update status" });
    expect(update).toBeEnabled();

    await user.type(screen.getByLabelText(/^title/i), "!");
    expect(update).toBeDisabled();

    await user.type(screen.getByLabelText(/^title/i), "{Backspace}");
    await user.click(update);
    expect(api.publish).toHaveBeenCalledWith("recipes", "1", {
      status: "APPROVED",
      reviewNotes: undefined,
    });
  });

  it("creates new content as a draft", async () => {
    api.create.mockResolvedValue({ id: "2" });
    const user = userEvent.setup();
    render(<ContentEditor type={recipes} id={null} onClose={vi.fn()} onChanged={vi.fn()} />);

    await user.type(screen.getByLabelText(/^title/i), "Salad");
    await user.type(screen.getByLabelText(/^description/i), "Cold");
    await user.click(screen.getByRole("button", { name: "Create draft" }));

    expect(api.create).toHaveBeenCalledWith("recipes", {
      title: "Salad",
      description: "Cold",
      status: "DRAFT",
    });
  });
});

describe("ImagesScreen", () => {
  it("lists items without an image and attaches one by URL", async () => {
    api.list.mockResolvedValue({
      items: [
        { id: "1", title: "Soup", imageUrl: "" },
        { id: "2", title: "Salad", imageUrl: "https://x.test/salad.jpg" },
      ],
      pagination: { page: 1, limit: 100, total: 2, totalPages: 1, hasNextPage: false },
    });
    api.update.mockResolvedValue({});
    const user = userEvent.setup();
    render(<ImagesScreen />);

    const input = await screen.findByLabelText("Image URL for Soup");
    expect(screen.queryByLabelText("Image URL for Salad")).not.toBeInTheDocument();

    await user.type(input, "not a url");
    await user.click(screen.getByRole("button", { name: "Attach" }));
    expect(api.update).not.toHaveBeenCalled();

    await user.clear(input);
    await user.type(input, "https://x.test/soup.jpg");
    await user.click(screen.getByRole("button", { name: "Attach" }));
    await waitFor(() =>
      expect(api.update).toHaveBeenCalledWith("recipes", "1", {
        imageUrl: "https://x.test/soup.jpg",
      }),
    );
  });
});
