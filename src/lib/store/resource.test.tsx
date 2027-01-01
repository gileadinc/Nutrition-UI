import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { clearSession, setSession } from "@/lib/auth/session";
import { resetCache, useCached } from "./resource";

afterEach(() => {
  clearSession();
  resetCache();
});

describe("useCached across session changes", () => {
  it("keeps loaded data when the same person's token is refreshed", async () => {
    setSession({ accessToken: "a", userId: "u1" });
    const fetcher = vi.fn().mockResolvedValue("meals");
    const { result } = renderHook(() => useCached("test:entries", fetcher));
    await waitFor(() => expect(result.current.data).toBe("meals"));

    act(() => void setSession({ accessToken: "b" }));

    expect(result.current.data).toBe("meals");
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("refetches under a mounted screen when another account signs in", async () => {
    setSession({ accessToken: "a", userId: "u1" });
    const fetcher = vi.fn().mockResolvedValueOnce("first").mockResolvedValue("second");
    const { result } = renderHook(() => useCached("test:entries", fetcher));
    await waitFor(() => expect(result.current.data).toBe("first"));

    act(() => void setSession({ accessToken: "b", userId: "u2" }));

    await waitFor(() => expect(result.current.data).toBe("second"));
  });
});
