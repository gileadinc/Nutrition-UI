import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, authApi } from "@/lib/api";
import { ForgotPasswordScreen } from "./ForgotPassword";

const push = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: vi.fn(), back: vi.fn() }),
  usePathname: () => "/forgot-password",
  useSearchParams: () => new URLSearchParams(),
}));

const NOT_REGISTERED = "This email is not registered. Please create an account to continue.";

const submit = async (email: string) => {
  await userEvent.type(screen.getByLabelText("Email"), email);
  await userEvent.click(screen.getByRole("button", { name: "Send reset link" }));
};

describe("ForgotPasswordScreen", () => {
  beforeEach(() => {
    push.mockClear();
    vi.restoreAllMocks();
  });

  it("continues the reset flow for a registered email", async () => {
    vi.spyOn(authApi, "forgotPassword").mockResolvedValue(null);
    render(<ForgotPasswordScreen />);

    await submit("sam@example.com");

    expect(push).toHaveBeenCalledWith("/reset-link-sent?email=sam%40example.com");
    expect(screen.queryByText(NOT_REGISTERED)).not.toBeInTheDocument();
  });

  it("offers to create an account for an unregistered email", async () => {
    vi.spyOn(authApi, "forgotPassword").mockRejectedValue(
      new ApiError("No account found with this email address.", { kind: "api", status: 404 }),
    );
    render(<ForgotPasswordScreen />);

    await submit("nobody@example.com");

    expect(screen.getByRole("alert")).toHaveTextContent(NOT_REGISTERED);
    expect(push).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Create account" }));
    expect(push).toHaveBeenCalledWith("/signup");
  });

  it("clears the message once the email is edited", async () => {
    vi.spyOn(authApi, "forgotPassword").mockRejectedValue(
      new ApiError("No account found with this email address.", { kind: "api", status: 404 }),
    );
    render(<ForgotPasswordScreen />);
    await submit("nobody@example.com");

    await userEvent.type(screen.getByLabelText("Email"), "a");

    expect(screen.queryByText(NOT_REGISTERED)).not.toBeInTheDocument();
  });

  it("rejects an invalid email format without calling the API", async () => {
    const request = vi.spyOn(authApi, "forgotPassword");
    render(<ForgotPasswordScreen />);

    // "abc" is stopped by the browser itself; this gets past it and reaches our own check.
    await submit("sam@example");

    expect(screen.getByRole("alert")).toHaveTextContent("Enter a valid email address.");
    expect(screen.queryByRole("button", { name: "Create account" })).not.toBeInTheDocument();
    expect(request).not.toHaveBeenCalled();
  });

  it("shows other failures as an ordinary error", async () => {
    vi.spyOn(authApi, "forgotPassword").mockRejectedValue(
      new ApiError("Too many requests right now.", { kind: "api", status: 429 }),
    );
    render(<ForgotPasswordScreen />);

    await submit("sam@example.com");

    expect(screen.getByRole("alert")).toHaveTextContent("Too many requests right now.");
    expect(screen.queryByRole("button", { name: "Create account" })).not.toBeInTheDocument();
  });
});
