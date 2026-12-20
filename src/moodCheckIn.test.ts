import { describe, expect, it } from "vitest";
import {
  buildRecentMoodCheckInTrail,
  createDailyMoodCheckIn,
  getTodayMoodCheckIn,
  mergeMoodCheckIns,
  normalizeMoodCheckInEmotion,
  normalizeMoodCheckInIntensity,
  normalizeMoodCheckInNote,
  upsertDailyMoodCheckIn,
} from "./moodCheckIn";

describe("Daily Mood Check-In helpers", () => {
  const refMorning = new Date(2026, 11, 15, 8, 30, 0); // Dec 15, 2026 local

  it("normalizes emotion, intensity, and note safely within schema bounds", () => {
    expect(normalizeMoodCheckInEmotion("CALM")).toBe("calm");
    expect(normalizeMoodCheckInEmotion("unknown")).toBe("reflective");

    expect(normalizeMoodCheckInIntensity(10)).toBe(5);
    expect(normalizeMoodCheckInIntensity(0)).toBe(1);
    expect(normalizeMoodCheckInIntensity("4")).toBe(4);
    expect(normalizeMoodCheckInIntensity(undefined, 2)).toBe(2);

    expect(normalizeMoodCheckInNote("  Feeling steady  ")).toBe("Feeling steady");
    expect(normalizeMoodCheckInNote("a".repeat(200)).length).toBe(160);
  });

  it("creates, upserts, and retrieves today's check-in by local YYYY-MM-DD key", () => {
    const first = createDailyMoodCheckIn("calm", {
      intensity: 4,
      note: "Quiet coffee before work.",
      referenceDate: refMorning,
    });
    expect(first.id).toBe("2026-12-15");
    expect(first.dateKey).toBe("2026-12-15");
    expect(first.sentiment).toBe("positive");

    const list1 = upsertDailyMoodCheckIn([], first);
    expect(getTodayMoodCheckIn(list1, refMorning)?.emotion).toBe("calm");

    const updated = createDailyMoodCheckIn("energized", {
      intensity: 5,
      note: "Ready to build.",
      referenceDate: new Date(2026, 11, 15, 11, 0, 0),
    });
    const list2 = upsertDailyMoodCheckIn(list1, updated);
    expect(list2).toHaveLength(1);
    expect(getTodayMoodCheckIn(list2, refMorning)?.emotion).toBe("energized");
    expect(getTodayMoodCheckIn(list2, refMorning)?.intensity).toBe(5);
  });

  it("merges local and cloud check-ins by newest recordedAt and builds a 7-day trail", () => {
    const localOlder = createDailyMoodCheckIn("tired", {
      intensity: 2,
      referenceDate: new Date(2026, 11, 15, 7, 0, 0),
    });
    const cloudNewer = createDailyMoodCheckIn("hopeful", {
      intensity: 4,
      note: "Synced from phone",
      referenceDate: new Date(2026, 11, 15, 9, 0, 0),
    });
    const yesterday = createDailyMoodCheckIn("reflective", {
      intensity: 3,
      referenceDate: new Date(2026, 11, 14, 20, 0, 0),
    });

    const merged = mergeMoodCheckIns([localOlder], [cloudNewer, yesterday]);
    expect(merged).toHaveLength(2);
    expect(merged[0].emotion).toBe("hopeful");

    const trail = buildRecentMoodCheckInTrail(merged, 7, refMorning);
    expect(trail).toHaveLength(7);
    expect(trail[6].isToday).toBe(true);
    expect(trail[6].checkIn?.emotion).toBe("hopeful");
    expect(trail[5].checkIn?.emotion).toBe("reflective");
    expect(trail[0].checkIn).toBeNull();
  });
});
