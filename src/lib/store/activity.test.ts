import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const createWorkout = vi.fn();
const deleteWorkout = vi.fn();

vi.mock("@/lib/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api")>()),
  fitnessApi: { createWorkout, deleteWorkout, listWorkouts: vi.fn(), itemsOf: vi.fn() },
}));
vi.mock("@/lib/auth/session", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/auth/session")>()),
  getSession: () => ({ accessToken: "token", idToken: null, refreshToken: null, email: "a@b.com", userId: "u1", expiresAt: null, sessionExpiresAt: null }),
}));

describe("activity store: Undo racing the server create", () => {
  beforeEach(() => {
    window.localStorage.clear();
    createWorkout.mockReset();
    deleteWorkout.mockReset();
  });
  afterEach(() => vi.restoreAllMocks());

  it("waits for the in-flight create before deleting, instead of leaving the workout on the server", async () => {
    let resolveCreate!: (w: { workoutId: string }) => void;
    createWorkout.mockReturnValue(new Promise((resolve) => (resolveCreate = resolve)));
    deleteWorkout.mockResolvedValue(undefined);

    const { useActivity } = await import("./activity");
    const { result } = renderHook(() => useActivity());

    let entryId = "";
    act(() => {
      entryId = result.current.add({ name: "Brisk walk", minutes: 5, calories: 28 }).id;
    });
    expect(result.current.entries).toHaveLength(1);

    // Undo fires immediately, before the server has returned a workout id.
    act(() => {
      result.current.remove(entryId);
    });
    expect(result.current.entries).toHaveLength(0);
    expect(deleteWorkout).not.toHaveBeenCalled();

    // The create now resolves with the server id.
    await act(async () => {
      resolveCreate({ workoutId: "server-123" });
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(deleteWorkout).toHaveBeenCalledWith("server-123");
  });
});
