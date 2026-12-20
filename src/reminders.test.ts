import { describe, expect, it } from "vitest";
import {
  DEFAULT_NOTIFICATION_REMINDERS,
  computeNextReminderLabel,
  evaluateDueReminders,
  formatReminderTime12h,
  isWithinQuietHours,
  normalizeNotificationReminders,
} from "./reminders";

describe("reminders scheduling and normalization", () => {
  it("normalizes partial, invalid, or duplicate reminder settings safely", () => {
    const normalized = normalizeNotificationReminders({
      moodCheckInEnabled: false,
      moodCheckInTime: "99:99",
      moodCheckInDays: [5, 1, 5, 9, -1] as any,
      journalReflectionTime: "21:15",
      deliveryChannel: "invalid" as any,
      quietHoursEnabled: true,
      quietHoursStart: "23:30",
      quietHoursEnd: "bad",
    });

    expect(normalized.moodCheckInEnabled).toBe(false);
    expect(normalized.moodCheckInTime).toBe(
      DEFAULT_NOTIFICATION_REMINDERS.moodCheckInTime
    );
    expect(normalized.moodCheckInDays).toEqual([1, 5]);
    expect(normalized.journalReflectionTime).toBe("21:15");
    expect(normalized.deliveryChannel).toBe("in-app");
    expect(normalized.quietHoursEnabled).toBe(true);
    expect(normalized.quietHoursStart).toBe("23:30");
    expect(normalized.quietHoursEnd).toBe(
      DEFAULT_NOTIFICATION_REMINDERS.quietHoursEnd
    );
  });

  it("formats 24-hour reminder times in readable 12-hour format", () => {
    expect(formatReminderTime12h("00:05")).toBe("12:05 AM");
    expect(formatReminderTime12h("09:00")).toBe("9:00 AM");
    expect(formatReminderTime12h("12:30")).toBe("12:30 PM");
    expect(formatReminderTime12h("20:45")).toBe("8:45 PM");
  });

  it("evaluates both same-day and overnight quiet hours accurately", () => {
    // Overnight 22:00 - 07:00
    expect(isWithinQuietHours(23 * 60, "22:00", "07:00")).toBe(true);
    expect(isWithinQuietHours(2 * 60 + 30, "22:00", "07:00")).toBe(true);
    expect(isWithinQuietHours(7 * 60, "22:00", "07:00")).toBe(false);
    expect(isWithinQuietHours(14 * 60, "22:00", "07:00")).toBe(false);

    // Same-day 13:00 - 15:00
    expect(isWithinQuietHours(13 * 60 + 15, "13:00", "15:00")).toBe(true);
    expect(isWithinQuietHours(15 * 60, "13:00", "15:00")).toBe(false);
    expect(isWithinQuietHours(10 * 60, "13:00", "15:00")).toBe(false);
  });

  it("evaluates due reminders based on schedule, completion state, quiet hours, and dismissals", () => {
    // Wednesday 2026-03-04 at 20:30 local time (weekday = 3)
    const wedEvening = new Date(2026, 2, 4, 20, 30, 0);
    const settings = normalizeNotificationReminders({
      moodCheckInEnabled: true,
      moodCheckInTime: "09:00",
      moodCheckInDays: [3],
      journalReflectionEnabled: true,
      journalReflectionTime: "20:00",
      journalReflectionDays: [3],
      onlyRemindIfPending: true,
      quietHoursEnabled: false,
    });

    // Both pending -> both due
    const dueBoth = evaluateDueReminders({
      reminders: settings,
      hasCheckedInToday: false,
      hasJournaledToday: false,
      referenceDate: wedEvening,
    });
    expect(dueBoth.map((a) => a.kind)).toEqual(["mood", "journal"]);

    // Mood checked in -> only journal due when onlyRemindIfPending is true
    const dueJournalOnly = evaluateDueReminders({
      reminders: settings,
      hasCheckedInToday: true,
      hasJournaledToday: false,
      referenceDate: wedEvening,
    });
    expect(dueJournalOnly.map((a) => a.kind)).toEqual(["journal"]);

    // Dismissed journal key suppresses journal reminder
    const suppressedDismissed = evaluateDueReminders({
      reminders: settings,
      hasCheckedInToday: true,
      hasJournaledToday: false,
      dismissedKeys: ["journal:2026-03-04"],
      referenceDate: wedEvening,
    });
    expect(suppressedDismissed).toEqual([]);

    // Quiet hours suppresses all reminders
    const quietSuppressed = evaluateDueReminders({
      reminders: {
        ...settings,
        quietHoursEnabled: true,
        quietHoursStart: "20:00",
        quietHoursEnd: "07:00",
      },
      hasCheckedInToday: false,
      hasJournaledToday: false,
      referenceDate: wedEvening,
    });
    expect(quietSuppressed).toEqual([]);

    // Non-matching weekday yields no due reminders
    const wrongDay = new Date(2026, 2, 5, 20, 30, 0); // Thursday (4)
    expect(
      evaluateDueReminders({
        reminders: settings,
        hasCheckedInToday: false,
        hasJournaledToday: false,
        referenceDate: wrongDay,
      })
    ).toEqual([]);
  });

  it("computes next scheduled reminder labels cleanly", () => {
    const wedMorning = new Date(2026, 2, 4, 8, 15, 0); // Wed 8:15 AM
    expect(computeNextReminderLabel(false, "09:00", [0, 1, 2, 3, 4, 5, 6], wedMorning)).toBe(
      "Paused"
    );
    expect(computeNextReminderLabel(true, "09:00", [], wedMorning)).toBe(
      "No days selected"
    );
    expect(computeNextReminderLabel(true, "09:00", [3, 4], wedMorning)).toBe(
      "Today at 9:00 AM"
    );
    expect(computeNextReminderLabel(true, "08:00", [3, 4], wedMorning)).toBe(
      "Tomorrow at 8:00 AM"
    );
    expect(computeNextReminderLabel(true, "08:00", [5], wedMorning)).toBe(
      "Fri at 8:00 AM"
    );
  });
});
