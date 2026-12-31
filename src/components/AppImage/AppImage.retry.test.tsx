import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AppImage } from "./AppImage";

const image = () => screen.getByRole("img", { name: "Soup" });
const fail = () => fireEvent.error(image());
const wait = () => act(() => vi.advanceTimersByTime(4000));

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("AppImage retry", () => {
  it("tries a failed image again, then leaves the placeholder", () => {
    render(<AppImage src="https://api.test/soup.png" alt="Soup" />);
    for (let retry = 0; retry < 2; retry++) {
      fail();
      expect(image().tagName).toBe("DIV");
      wait();
      expect(image().tagName).toBe("IMG");
    }
    fail();
    wait();
    expect(image().tagName).toBe("DIV");
  });
});
