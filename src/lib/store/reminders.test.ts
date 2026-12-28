import { beforeEach, describe, expect, it } from "vitest";
import {
  addReminder,
  dueReminders,
  readReminders,
  removeReminder,
  repeatLabel,
} from "./reminders";

// Monday 28 December 2026.
const at = (h: number, m = 0, day = 28) => new Date(2026, 11, day, h, m);
const due = (now: Date) => dueReminders(readReminders("u1").reminders, now);

describe("custom reminders", () => {
  beforeEach(() => window.localStorage.clear());

  it("shows a reminder once its time has come, and again the next day", () => {
    addReminder("u1", "water", "09:00", {}, at(8));
    expect(due(at(8, 59))).toHaveLength(0);
    expect(due(at(9))[0].title).toBe("Water reminder");
    expect(due(at(10, 0, 29))[0].id).not.toBe(due(at(9))[0].id);
  });

  it("waits for the next day when the time had already passed on creation", () => {
    addReminder("u1", "meal", "08:00", {}, at(12));
    expect(due(at(13))).toHaveLength(0);
    expect(due(at(8, 0, 29))).toHaveLength(1);
  });

  it("follows the chosen weekdays and dates", () => {
    addReminder("u1", "activity", "07:00", { days: [2] }, at(6));
    addReminder("u1", "weight", "07:00", { dates: ["2026-12-30"] }, at(6));
    expect(due(at(8))).toHaveLength(0);
    expect(due(at(8, 0, 29)).map((n) => n.title)).toEqual(["Activity reminder"]);
    expect(due(at(8, 0, 30)).map((n) => n.title)).toEqual(["Weigh-in reminder"]);
  });

  it("ignores duplicates, keeps accounts apart and removes", () => {
    addReminder("u1", "meal", "12:30");
    addReminder("u1", "meal", "12:30");
    expect(readReminders("u1").reminders).toHaveLength(1);
    expect(readReminders("u2").reminders).toHaveLength(0);
    removeReminder("u1", readReminders("u1").reminders[0].id);
    expect(readReminders("u1").reminders).toHaveLength(0);
  });

  it("describes the repeat", () => {
    expect(repeatLabel({})).toBe("Every day");
    expect(repeatLabel({ days: [1, 3] })).toBe("Mon, Wed");
  });
});
