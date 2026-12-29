import { afterEach, describe, expect, it, vi } from "vitest";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BetaSignupButton } from "./BetaSignup";
import { BetaSignupError } from "@/lib/beta/submit";

const submit = vi.fn();
vi.mock("@/lib/beta/submit", async (orig) => ({
  ...(await orig<typeof import("@/lib/beta/submit")>()),
  submitBetaSignup: (...args: unknown[]) => submit(...args),
}));

afterEach(() => submit.mockReset());

async function openAndFill() {
  const user = userEvent.setup();
  render(<BetaSignupButton>Sign up as beta tester</BetaSignupButton>);
  await user.click(screen.getByRole("button", { name: /sign up as beta tester/i }));
  await user.type(screen.getByLabelText(/first name/i), "Ada");
  await user.type(screen.getByLabelText(/last name/i), "Lovelace");
  await user.type(screen.getByLabelText(/^email/i), "ada@x.com");
  await user.type(screen.getByLabelText(/phone/i), "+15550100");
  return user;
}

describe("BetaSignupButton", () => {
  it("submits the details and shows a confirmation", async () => {
    submit.mockResolvedValue(undefined);
    const user = await openAndFill();
    await user.click(screen.getByRole("button", { name: /join the beta/i }));
    expect(await screen.findByText(/you’re on the list/i)).toBeInTheDocument();
    expect(submit).toHaveBeenCalledWith(
      expect.objectContaining({ firstName: "Ada", lastName: "Lovelace", email: "ada@x.com" }),
    );
  });

  it("shows the error and keeps the form when sending fails", async () => {
    submit.mockRejectedValue(new BetaSignupError("Try again later."));
    const user = await openAndFill();
    await user.click(screen.getByRole("button", { name: /join the beta/i }));
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Try again later."));
    expect(screen.getByLabelText(/first name/i)).toHaveValue("Ada");
  });
});

describe("BetaSignupButton validation", () => {
  it("rejects an email with no dot in the domain", async () => {
    const user = userEvent.setup();
    render(<BetaSignupButton>Sign up as beta tester</BetaSignupButton>);
    await user.click(screen.getByRole("button", { name: /sign up as beta tester/i }));
    await user.type(screen.getByLabelText(/first name/i), "Ada");
    await user.type(screen.getByLabelText(/last name/i), "Lovelace");
    await user.type(screen.getByLabelText(/^email/i), "ada@x");
    await user.type(screen.getByLabelText(/phone/i), "+15550100");
    await user.click(screen.getByRole("button", { name: /join the beta/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/valid email/i);
    expect(submit).not.toHaveBeenCalled();
  });

  it("rejects a name made only of spaces", async () => {
    const user = await openAndFillWithPhone("+15550100");
    await user.clear(screen.getByLabelText(/first name/i));
    await user.type(screen.getByLabelText(/first name/i), "   ");
    await user.click(screen.getByRole("button", { name: /join the beta/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/first and last name/i);
    expect(submit).not.toHaveBeenCalled();
  });

  it("limits fields to the lengths the API accepts", async () => {
    // Checks the attribute: user-event doesn't enforce it on every input type, browsers do.
    await openAndFillWithPhone("+15550100");
    expect(screen.getByLabelText(/phone/i)).toHaveAttribute("maxlength", "40");
    expect(screen.getByLabelText(/first name/i)).toHaveAttribute("maxlength", "120");
  });

  it("rejects a phone number that is too short", async () => {
    const user = await openAndFillWithPhone("12345");
    await user.click(screen.getByRole("button", { name: /join the beta/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/valid phone/i);
    expect(submit).not.toHaveBeenCalled();
  });
});

async function openAndFillWithPhone(phone: string) {
  const user = userEvent.setup();
  render(<BetaSignupButton>Sign up as beta tester</BetaSignupButton>);
  await user.click(screen.getByRole("button", { name: /sign up as beta tester/i }));
  await user.type(screen.getByLabelText(/first name/i), "Ada");
  await user.type(screen.getByLabelText(/last name/i), "Lovelace");
  await user.type(screen.getByLabelText(/^email/i), "ada@x.com");
  await user.type(screen.getByLabelText(/phone/i), phone);
  return user;
}

describe("BetaSignupButton dismissal", () => {
  it("closes on Escape, outside click, and the X button", async () => {
    const user = userEvent.setup();
    render(<BetaSignupButton>Sign up as beta tester</BetaSignupButton>);
    await user.click(screen.getByRole("button", { name: /sign up as beta tester/i }));

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /sign up as beta tester/i }));
    const dialog = screen.getByRole("dialog");
    await user.click(dialog.parentElement as HTMLElement);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /sign up as beta tester/i }));
    await user.click(screen.getByRole("button", { name: /close/i }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});

describe("BetaSignupButton with the reCAPTCHA checkbox", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    delete (window as { grecaptcha?: unknown }).grecaptcha;
  });

  it("holds the form and offers a retry when the check can’t load", async () => {
    vi.stubEnv("NEXT_PUBLIC_RECAPTCHA_CHECKBOX_SITE_KEY_DEV", "dev-key");
    const append = document.head.appendChild.bind(document.head);
    let attempts = 0;
    vi.spyOn(document.head, "appendChild").mockImplementation((node) => {
      if (!(node instanceof HTMLScriptElement)) return append(node);
      attempts += 1;
      queueMicrotask(() => node.onerror?.(new Event("error")));
      return node;
    });
    // A detached script can't be removed, which the loader does on failure.
    vi.spyOn(HTMLScriptElement.prototype, "remove").mockImplementation(() => {});
    const user = await openAndFill();

    expect(await screen.findByText(/check didn’t load/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /join the beta/i }));
    expect(submit).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: /try again/i }));
    await waitFor(() => expect(attempts).toBe(2));
  });

  it("needs the box ticked, sends its token, and clears it after a failure", async () => {
    vi.stubEnv("NEXT_PUBLIC_RECAPTCHA_CHECKBOX_SITE_KEY_DEV", "dev-key");
    let tick: (token: string) => void = () => {};
    const reset = vi.fn();
    (window as { grecaptcha?: unknown }).grecaptcha = {
      ready: (cb: () => void) => cb(),
      render: (_el: HTMLElement, options: { callback: (token: string) => void }) => {
        tick = options.callback;
        return 1;
      },
      reset,
    };
    const append = document.head.appendChild.bind(document.head);
    vi.spyOn(document.head, "appendChild").mockImplementation((node) => {
      if (!(node instanceof HTMLScriptElement)) return append(node);
      queueMicrotask(() => node.onload?.(new Event("load")));
      return node;
    });
    submit.mockRejectedValue(new BetaSignupError("Try again later."));
    const user = await openAndFill();
    const join = screen.getByRole("button", { name: /join the beta/i });

    await user.click(join);
    expect(screen.getByRole("alert")).toHaveTextContent(/not a robot/i);
    expect(submit).not.toHaveBeenCalled();

    act(() => tick("token-1"));
    await user.click(join);
    expect(submit).toHaveBeenCalledWith(expect.objectContaining({ recaptchaToken: "token-1" }));
    await waitFor(() => expect(reset).toHaveBeenCalledWith(1));

    await user.click(join);
    expect(screen.getByRole("alert")).toHaveTextContent(/not a robot/i);
    expect(submit).toHaveBeenCalledTimes(1);
  });

});
