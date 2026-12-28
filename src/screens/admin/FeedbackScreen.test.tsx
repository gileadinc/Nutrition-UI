import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, feedbackApi, type Feedback } from "@/lib/api";
import { FeedbackScreen } from "./FeedbackScreen";

const item = (over: Partial<Feedback> = {}): Feedback => ({
  feedbackId: "f1",
  category: "bug",
  message: "The timer stops",
  rating: 2,
  screen: "feedback",
  appVersion: null,
  platform: "web",
  followUp: { consent: false, contactEmail: null, contactPhone: null },
  status: "new",
  adminNotes: null,
  createdAt: "2026-12-20T12:00:00Z",
  ...over,
});

const failure = () => new ApiError("Server unavailable", { kind: "api", status: 500 });
const detail = () => within(screen.getByLabelText("Feedback detail"));

describe("admin feedback", { timeout: 20000 }, () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("shows only a loading state until the list arrives", () => {
    vi.spyOn(feedbackApi, "adminList").mockReturnValue(new Promise(() => {}));
    render(<FeedbackScreen />);

    expect(screen.getByRole("status")).toHaveTextContent("Loading feedback");
    expect(screen.queryByLabelText("Feedback metrics")).not.toBeInTheDocument();
    expect(screen.queryByText("No feedback here yet")).not.toBeInTheDocument();
  });

  it("does not call a failed load an empty inbox, and can retry", async () => {
    const list = vi.spyOn(feedbackApi, "adminList").mockRejectedValueOnce(failure()).mockResolvedValue([item()]);
    const user = userEvent.setup();
    render(<FeedbackScreen />);

    expect(await screen.findByRole("alert")).toHaveTextContent("Feedback didn’t load");
    expect(screen.queryByLabelText("Feedback metrics")).not.toBeInTheDocument();
    expect(screen.queryByText("No feedback here yet")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("list", { name: "Feedback list" })).toHaveTextContent("The timer stops");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(list).toHaveBeenCalledTimes(2);
  });

  it("keeps the list on screen when a refresh fails", async () => {
    vi.spyOn(feedbackApi, "adminList").mockResolvedValueOnce([item()]).mockRejectedValue(failure());
    vi.spyOn(feedbackApi, "adminUpdate").mockResolvedValue(item({ status: "reviewed" }));
    const user = userEvent.setup();
    render(<FeedbackScreen />);

    await user.click(await screen.findByRole("button", { name: "Reviewed" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("may be out of date");
    expect(screen.getByRole("list", { name: "Feedback list" })).toHaveTextContent("The timer stops");
  });

  it("says when there is no feedback", async () => {
    vi.spyOn(feedbackApi, "adminList").mockResolvedValue([]);
    render(<FeedbackScreen />);

    expect(await screen.findByText("No feedback here yet")).toBeInTheDocument();
  });

  it("shows the date and details, and no contact or follow-up without consent", async () => {
    // Contact details the API should have withheld must still not be shown.
    vi.spyOn(feedbackApi, "adminList").mockResolvedValue([
      item({ followUp: { consent: false, contactEmail: "private@example.com", contactPhone: null } }),
    ]);
    render(<FeedbackScreen />);
    await screen.findByRole("list", { name: "Feedback list" });

    expect(detail().getByText(/Dec 20, 2026/)).toHaveTextContent("Received Dec 20, 2026 · 2 of 5");
    expect(detail().getByRole("heading", { name: "Problem feedback" })).toBeInTheDocument();
    expect(detail().getByText("Did not agree to be contacted.")).toBeInTheDocument();
    expect(screen.queryByText(/private@example\.com/)).not.toBeInTheDocument();
    expect(detail().getByRole("button", { name: "Followed up" })).toBeDisabled();
  });

  it("can clear filters that match nothing", async () => {
    vi.spyOn(feedbackApi, "adminList").mockResolvedValue([item()]);
    const user = userEvent.setup();
    render(<FeedbackScreen />);

    await user.type(await screen.findByRole("searchbox"), "zzz");
    await user.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(screen.getByRole("list", { name: "Feedback list" })).toHaveTextContent("The timer stops");
  });

  it("shows contact details and allows follow-up with consent", async () => {
    vi.spyOn(feedbackApi, "adminList").mockResolvedValue([
      item({ followUp: { consent: true, contactEmail: "me@example.com", contactPhone: "+1 555 0100" } }),
    ]);
    const update = vi.spyOn(feedbackApi, "adminUpdate").mockResolvedValue(item());
    const user = userEvent.setup();
    render(<FeedbackScreen />);
    await screen.findByRole("list", { name: "Feedback list" });

    expect(detail().getByText("May be contacted: me@example.com, +1 555 0100")).toBeInTheDocument();
    await user.click(detail().getByRole("button", { name: "Followed up" }));
    expect(update).toHaveBeenCalledWith("f1", { status: "followed_up" });
  });
});
