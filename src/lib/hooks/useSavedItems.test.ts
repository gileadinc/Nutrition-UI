import { renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const listSavedItems = vi.fn();

vi.mock("@/lib/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api")>()),
  savedItemsApi: { listSavedItems },
}));
vi.mock("@/lib/auth", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/auth")>()),
  getSession: () => ({
    accessToken: "token",
    idToken: null,
    refreshToken: null,
    email: "a@b.com",
    userId: "u1",
    expiresAt: null,
    sessionExpiresAt: null,
  }),
  subscribe: () => () => {},
}));

describe("useSavedItems: a failed load is not the same as an empty list", () => {
  beforeEach(() => listSavedItems.mockReset());
  afterEach(() => vi.restoreAllMocks());

  it("flags loadFailed, not an empty list, when the fetch rejects", async () => {
    listSavedItems.mockRejectedValueOnce(new Error("500"));
    // Any later re-subscribe (e.g. from RTL's cleanup-triggered unmount) must not see another
    // rejection with nothing left awaiting it, or it surfaces as an unhandled rejection.
    listSavedItems.mockResolvedValue({ items: [], pagination: { hasNextPage: false } });

    const { useSavedItems } = await import("./useSavedItems");
    const { result, unmount } = renderHook(() => useSavedItems());

    await waitFor(() => {
      expect(result.current.loadFailed).toBe(true);
    });
    expect(result.current.items).toEqual([]);
    unmount();
  });
});
