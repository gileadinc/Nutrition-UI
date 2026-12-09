import { beforeEach, describe, expect, it } from "vitest";
import { IDLE_MS, touchVisit } from "./tracker";

describe("touchVisit", () => {
  beforeEach(() => window.localStorage.clear());

  it("keeps one visit while the visitor stays active and starts a new one after 30 idle minutes", () => {
    const t0 = 1_000_000;
    const first = touchVisit(t0);
    expect(first.isNew).toBe(true);

    const second = touchVisit(t0 + IDLE_MS - 1);
    expect(second.isNew).toBe(false);
    expect(second.visit.id).toBe(first.visit.id);
    expect(second.visit.startedAt).toBe(t0);

    const third = touchVisit(t0 + IDLE_MS - 1 + IDLE_MS);
    expect(third.isNew).toBe(true);
    expect(third.visit.id).not.toBe(first.visit.id);
  });
});
