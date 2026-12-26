import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, feedbackApi } from "@/lib/api";
import { FeedbackScreen } from "./FeedbackScreen";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => "/you/feedback",
  useParams: () => ({}),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/lib/auth/useSession", () => ({
  useSession: () => ({ accessToken: "token", email: "me@example.com" }),
}));

describe("sending feedback when signed in", { timeout: 20000 }, () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(feedbackApi, "listMine").mockResolvedValue([]);
  });

  async function write() {
    const user = userEvent.setup();
    render(<FeedbackScreen />);
    await user.click(screen.getByRole("radio", { name: "Praise" }));
    await user.type(screen.getByLabelText("Your feedback"), "Love it");
    return user;
  }

  it("sends no contact details without consent", async () => {
    const send = vi.spyOn(feedbackApi, "send").mockResolvedValue({} as never);
    const user = await write();
    await user.click(screen.getByRole("button", { name: "4 out of 5" }));
    await user.click(screen.getByRole("button", { name: "Send feedback" }));

    expect(send).toHaveBeenCalledWith({
      message: "Love it",
      category: "praise",
      screen: "feedback",
      rating: 4,
      followUpConsent: false,
    });
  });

  it("offers the account email once the person agrees, and explains a missing contact", async () => {
    const send = vi
      .spyOn(feedbackApi, "send")
      .mockRejectedValue(
        new ApiError("x", { kind: "api", status: 400, code: "CONTACT_REQUIRED" }),
      );
    const user = await write();
    await user.click(screen.getByRole("checkbox", { name: /contact me/ }));
    expect(screen.getByLabelText("Contact email")).toHaveValue("me@example.com");
    await user.type(screen.getByLabelText("Phone (optional)"), "+1 555 0100");
    await user.click(screen.getByRole("button", { name: "Send feedback" }));

    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({
        followUpConsent: true,
        contactEmail: "me@example.com",
        contactPhone: "+1 555 0100",
      }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent("Add an email or phone");
  });
});
