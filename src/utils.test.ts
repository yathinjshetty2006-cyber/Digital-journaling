import { describe, expect, it } from "vitest";
import {
  buildEntryShareMailtoHref,
  calculateReadingTimeProgress,
  calculateScrollProgressPercent,
  computeAllCategoryDailyReadingGoals,
  computeCategoryDailyReadingGoalProgress,
  computeDailyWellnessGoalProgress,
  computeDashboardWellnessGoalsSummary,
  computeJournalingStreak,
  countEntryWords,
  estimateEntryReadingTime,
  getCircularProgressGeometry,
  getReadingSpeedWpm,
  hasGeneratedSummary,
  normalizeDailyReadingGoalMinutes,
  normalizeDailyWellnessGoal,
  normalizeDailyWellnessGoalFocus,
  normalizeReadingSpeed,
  resolveEntryReadProgress,
} from "./utils";
import { JournalEntry } from "./types";

function makeEntry(overrides: Partial<JournalEntry>): JournalEntry {
  return {
    id: overrides.id ?? "rt-1",
    timestamp: overrides.timestamp ?? "2026-11-19T04:00:00.000Z",
    category: overrides.category ?? "Gratitude",
    content: overrides.content ?? "",
    sentiment: overrides.sentiment ?? "positive",
    moodTags: overrides.moodTags ?? [],
    summary: overrides.summary ?? "",
    ...overrides,
  };
}

describe("countEntryWords & estimateEntryReadingTime", () => {
  it("returns '< 1 min read' for empty or brief journal entries", () => {
    const empty = makeEntry({ content: "", summary: "" });
    expect(countEntryWords(empty)).toBe(0);
    expect(estimateEntryReadingTime(empty).label).toBe("< 1 min read");

    const shortEntry = makeEntry({
      content: "Quiet walk before sunrise helped clear my head.",
      summary: "Morning walk brought calm.",
    });
    expect(countEntryWords(shortEntry)).toBe(12);
    expect(estimateEntryReadingTime(shortEntry).label).toBe("< 1 min read");
  });

  it("calculates single and multi-minute reading times at 200 WPM", () => {
    const words180 = Array.from({ length: 180 }, (_, i) => `word${i}`).join(" ");
    const oneMinEntry = makeEntry({ content: words180 });
    expect(estimateEntryReadingTime(oneMinEntry)).toEqual({
      wordCount: 180,
      minutes: 1,
      label: "1 min read",
    });

    const words420 = Array.from({ length: 420 }, (_, i) => `word${i}`).join(" ");
    const twoMinEntry = makeEntry({ content: words420 });
    expect(estimateEntryReadingTime(twoMinEntry)).toEqual({
      wordCount: 420,
      minutes: 2,
      label: "2 min read",
    });

    const words1000 = Array.from({ length: 1000 }, (_, i) => `word${i}`).join(" ");
    const fiveMinEntry = makeEntry({ content: words1000 });
    expect(estimateEntryReadingTime(fiveMinEntry)).toEqual({
      wordCount: 1000,
      minutes: 5,
      label: "5 min read",
    });
  });

  it("includes structured module fields in word count and reading time estimation", () => {
    const dreamText = Array.from({ length: 240 }, () => "lucid").join(" ");
    const structuredDream = makeEntry({
      category: "Dream",
      content: "",
      summary: "Lucid flight over mountains.",
      dreamDetails: {
        title: "Mountain Horizon",
        timeWokeUp: "06:15",
        sleepQuality: "good",
        dreamCategory: "lucid",
        keyEmotions: ["calm"],
        symbols: "peaks, wind",
        meaningReflection: dreamText,
        lucidityLevel: "fully",
        intensity: 8,
      },
    });

    const estimate = estimateEntryReadingTime(structuredDream);
    expect(estimate.wordCount).toBeGreaterThanOrEqual(246);
    expect(estimate.minutes).toBe(1);
    expect(estimate.label).toBe("1 min read");
  });

  it("dynamically adjusts estimated reading time for slow, average, and fast reading speeds", () => {
    expect(normalizeReadingSpeed("slow")).toBe("slow");
    expect(normalizeReadingSpeed("fast")).toBe("fast");
    expect(normalizeReadingSpeed("unknown")).toBe("average");
    expect(getReadingSpeedWpm("slow")).toBe(130);
    expect(getReadingSpeedWpm("average")).toBe(200);
    expect(getReadingSpeedWpm("fast")).toBe(280);

    const words600 = Array.from({ length: 600 }, (_, i) => `word${i}`).join(" ");
    const longEntry = makeEntry({ content: words600 });

    expect(estimateEntryReadingTime(longEntry, "slow")).toEqual({
      wordCount: 600,
      minutes: 5,
      label: "5 min read",
    });
    expect(estimateEntryReadingTime(longEntry, "average")).toEqual({
      wordCount: 600,
      minutes: 3,
      label: "3 min read",
    });
    expect(estimateEntryReadingTime(longEntry, "fast")).toEqual({
      wordCount: 600,
      minutes: 2,
      label: "2 min read",
    });

    // 80-word reflection: '< 1 min read' at average/fast, '1 min read' at slow (130 WPM)
    const words80 = Array.from({ length: 80 }, (_, i) => `word${i}`).join(" ");
    const mediumEntry = makeEntry({ content: words80 });
    expect(estimateEntryReadingTime(mediumEntry, "slow").label).toBe("1 min read");
    expect(estimateEntryReadingTime(mediumEntry, "average").label).toBe("< 1 min read");
    expect(estimateEntryReadingTime(mediumEntry, "fast").label).toBe("< 1 min read");
  });

  it("identifies missing and placeholder summaries via hasGeneratedSummary", () => {
    expect(hasGeneratedSummary(undefined)).toBe(false);
    expect(hasGeneratedSummary(null)).toBe(false);
    expect(hasGeneratedSummary("")).toBe(false);
    expect(hasGeneratedSummary("   ")).toBe(false);
    expect(hasGeneratedSummary("Journal reflection saved.")).toBe(false);
    expect(hasGeneratedSummary("Reflection analyzed and archived.")).toBe(false);
    expect(hasGeneratedSummary("Quiet gratitude after finishing a difficult project.")).toBe(true);
  });
});

describe("computeJournalingStreak", () => {
  const refNow = new Date(2026, 10, 27, 15, 0, 0); // Nov 27, 2026 local

  function isoDaysAgo(daysAgo: number, hour = 10): string {
    const d = new Date(2026, 10, 27 - daysAgo, hour, 0, 0);
    return d.toISOString();
  }

  it("returns 0 streak and starter badge when no entries exist", () => {
    const stats = computeJournalingStreak([], refNow);
    expect(stats.currentStreak).toBe(0);
    expect(stats.longestStreak).toBe(0);
    expect(stats.totalActiveDays).toBe(0);
    expect(stats.loggedToday).toBe(false);
    expect(stats.isStreakActive).toBe(false);
    expect(stats.badge.id).toBe("starter");
    expect(stats.recentDays).toHaveLength(7);
    expect(stats.recentDays[6].isToday).toBe(true);
    expect(stats.recentDays.every((d) => !d.logged)).toBe(true);
  });

  it("counts consecutive days logged through today and deduplicates multiple entries per day", () => {
    const entries: JournalEntry[] = [
      makeEntry({ id: "s1", timestamp: isoDaysAgo(0, 9) }),
      makeEntry({ id: "s2", timestamp: isoDaysAgo(0, 18) }), // same day
      makeEntry({ id: "s3", timestamp: isoDaysAgo(1, 14) }),
      makeEntry({ id: "s4", timestamp: isoDaysAgo(2, 11) }),
      makeEntry({ id: "s5", timestamp: isoDaysAgo(5, 11) }), // gap before day 2
    ];

    const stats = computeJournalingStreak(entries, refNow);
    expect(stats.currentStreak).toBe(3);
    expect(stats.longestStreak).toBe(3);
    expect(stats.totalActiveDays).toBe(4);
    expect(stats.loggedToday).toBe(true);
    expect(stats.isStreakActive).toBe(true);
    expect(stats.badge.id).toBe("builder");
    expect(stats.badge.label).toBe("3-Day Consistency");
    expect(stats.badge.nextMilestoneDays).toBe(7);
  });

  it("preserves an active streak from yesterday when today has no entry yet and unlocks 7-day badge", () => {
    const entries: JournalEntry[] = Array.from({ length: 7 }, (_, i) =>
      makeEntry({ id: `w-${i}`, timestamp: isoDaysAgo(i + 1, 12) })
    );

    const stats = computeJournalingStreak(entries, refNow);
    expect(stats.loggedToday).toBe(false);
    expect(stats.isStreakActive).toBe(true);
    expect(stats.currentStreak).toBe(7);
    expect(stats.longestStreak).toBe(7);
    expect(stats.badge.id).toBe("week");
    expect(stats.badge.label).toBe("7-Day Habit Master");
  });

  it("resets currentStreak to 0 after a missed day while preserving longest historical streak", () => {
    const entries: JournalEntry[] = [
      makeEntry({ id: "old-1", timestamp: isoDaysAgo(4, 10) }),
      makeEntry({ id: "old-2", timestamp: isoDaysAgo(5, 10) }),
      makeEntry({ id: "old-3", timestamp: isoDaysAgo(6, 10) }),
      makeEntry({ id: "old-4", timestamp: isoDaysAgo(7, 10) }),
    ];

    const stats = computeJournalingStreak(entries, refNow);
    expect(stats.currentStreak).toBe(0);
    expect(stats.longestStreak).toBe(4);
    expect(stats.totalActiveDays).toBe(4);
    expect(stats.isStreakActive).toBe(false);
    expect(stats.badge.id).toBe("starter");
  });
});

describe("Daily Wellness Goal helpers", () => {
  const refNow = new Date(2026, 10, 27, 15, 0, 0);

  function isoDaysAgo(daysAgo: number, hour = 10): string {
    const d = new Date(2026, 10, 27 - daysAgo, hour, 0, 0);
    return d.toISOString();
  }

  it("normalizes and clamps daily goal targets between 1 and 20", () => {
    expect(normalizeDailyWellnessGoal(undefined)).toBe(1);
    expect(normalizeDailyWellnessGoal("")).toBe(1);
    expect(normalizeDailyWellnessGoal(0)).toBe(1);
    expect(normalizeDailyWellnessGoal(-4)).toBe(1);
    expect(normalizeDailyWellnessGoal(3.6)).toBe(4);
    expect(normalizeDailyWellnessGoal("5")).toBe(5);
    expect(normalizeDailyWellnessGoal(99)).toBe(20);
  });

  it("trims and bounds optional daily wellness goal focus text", () => {
    expect(normalizeDailyWellnessGoalFocus(undefined)).toBe("");
    expect(normalizeDailyWellnessGoalFocus("  Evening gratitude  ")).toBe("Evening gratitude");
    expect(normalizeDailyWellnessGoalFocus("x".repeat(120)).length).toBe(80);
  });

  it("computes today's goal progress accurately from local-date entries", () => {
    const entries: JournalEntry[] = [
      makeEntry({ id: "g1", timestamp: isoDaysAgo(0, 8) }),
      makeEntry({ id: "g2", timestamp: isoDaysAgo(0, 14) }),
      makeEntry({ id: "g3", timestamp: isoDaysAgo(1, 18) }),
    ];

    const inProgress = computeDailyWellnessGoalProgress(entries, 3, refNow);
    expect(inProgress.entriesToday).toBe(2);
    expect(inProgress.targetEntries).toBe(3);
    expect(inProgress.remainingEntries).toBe(1);
    expect(inProgress.percentComplete).toBe(67);
    expect(inProgress.isGoalMet).toBe(false);

    const achieved = computeDailyWellnessGoalProgress(entries, 2, refNow);
    expect(achieved.entriesToday).toBe(2);
    expect(achieved.remainingEntries).toBe(0);
    expect(achieved.percentComplete).toBe(100);
    expect(achieved.isGoalMet).toBe(true);

    const exceeded = computeDailyWellnessGoalProgress(entries, 1, refNow);
    expect(exceeded.entriesToday).toBe(2);
    expect(exceeded.remainingEntries).toBe(0);
    expect(exceeded.percentComplete).toBe(100);
    expect(exceeded.isGoalMet).toBe(true);
  });
});

describe("buildEntryShareMailtoHref", () => {
  it("builds a mailto: URL pre-populated with entry title, summary, content, and mood tags", () => {
    const entry = makeEntry({
      category: "Dream",
      summary: "Lucid reflection above mountain peaks.",
      content: "Felt calm & steady flying over snow-covered ridges.",
      moodTags: ["#lucid", "#calm"],
      dreamDetails: {
        title: "Mountain Flight",
        timeWokeUp: "06:30",
        sleepQuality: "good",
        dreamCategory: "lucid",
        keyEmotions: ["calm"],
        symbols: "peaks",
        meaningReflection: "Clarity",
        lucidityLevel: "fully",
        intensity: 8,
      },
    });

    const href = buildEntryShareMailtoHref(entry);
    expect(href.startsWith("mailto:?subject=")).toBe(true);
    expect(href).toContain("&body=");

    const url = new URL(href);
    const subject = url.searchParams.get("subject") || "";
    const body = url.searchParams.get("body") || "";

    expect(subject).toContain("Mountain Flight");
    expect(subject).toContain("Dream");
    expect(body).toContain("Summary:\nLucid reflection above mountain peaks.");
    expect(body).toContain("Content:\nFelt calm & steady flying over snow-covered ridges.");
    expect(body).toContain("#lucid #calm");
  });
});

describe("calculateScrollProgressPercent & resolveEntryReadProgress", () => {
  it("computes scroll progress accurately across start, mid-scroll, bottom, and non-scrollable content", () => {
    expect(calculateScrollProgressPercent(0, 1200, 400)).toBe(0);
    expect(calculateScrollProgressPercent(400, 1200, 400)).toBe(50);
    expect(calculateScrollProgressPercent(790, 1200, 400)).toBe(100);
    expect(calculateScrollProgressPercent(800, 1200, 400)).toBe(100);
    expect(calculateScrollProgressPercent(0, 380, 400)).toBe(100);
    expect(calculateScrollProgressPercent(0, 0, 0)).toBe(0);
  });

  it("resolves effective card progress honoring explicit read status and clamping stored values", () => {
    expect(resolveEntryReadProgress({ isRead: true }, 0)).toBe(100);
    expect(resolveEntryReadProgress({ isRead: true }, 35)).toBe(100);
    expect(resolveEntryReadProgress({ isRead: false }, 42)).toBe(42);
    expect(resolveEntryReadProgress({ isRead: undefined }, undefined)).toBe(0);
    expect(resolveEntryReadProgress({ isRead: false }, 140)).toBe(100);
    expect(resolveEntryReadProgress({ isRead: false }, -10)).toBe(0);
  });
});

describe("calculateReadingTimeProgress & getCircularProgressGeometry", () => {
  it("computes remaining reading time and word progress relative to entry length and reading speed", () => {
    const words800 = Array.from({ length: 800 }, (_, i) => `word${i}`).join(" ");
    const entry = makeEntry({ content: words800, isRead: false });

    const unread = calculateReadingTimeProgress(entry, 0, "average");
    expect(unread.progressPercent).toBe(0);
    expect(unread.wordCount).toBe(800);
    expect(unread.readWords).toBe(0);
    expect(unread.totalLabel).toBe("4 min read");
    expect(unread.remainingLabel).toBe("4 min read");
    expect(unread.statusLabel).toBe("4 min read · 800 words");

    const halfAverage = calculateReadingTimeProgress(entry, 50, "average");
    expect(halfAverage.progressPercent).toBe(50);
    expect(halfAverage.readWords).toBe(400);
    expect(halfAverage.remainingWords).toBe(400);
    expect(halfAverage.elapsedLabel).toBe("2 min read");
    expect(halfAverage.remainingLabel).toBe("2 min left");
    expect(halfAverage.statusLabel).toBe("2 min left of 4 min read");

    const halfSlow = calculateReadingTimeProgress(entry, 50, "slow");
    expect(halfSlow.totalLabel).toBe("6 min read");
    expect(halfSlow.remainingLabel).toBe("3 min left");
    expect(halfSlow.statusLabel).toBe("3 min left of 6 min read");

    const completed = calculateReadingTimeProgress(
      makeEntry({ content: words800, isRead: true }),
      25,
      "fast"
    );
    expect(completed.progressPercent).toBe(100);
    expect(completed.readWords).toBe(800);
    expect(completed.remainingWords).toBe(0);
    expect(completed.remainingLabel).toBe("Completed");
    expect(completed.statusLabel).toBe("Completed · 3 min read");
  });

  it("computes accurate circular SVG stroke geometry across 0%, 50%, 100%, and out-of-bounds values", () => {
    const emptyRing = getCircularProgressGeometry(0, 44, 4);
    expect(emptyRing.radius).toBe(20);
    expect(emptyRing.circumference).toBeCloseTo(2 * Math.PI * 20, 3);
    expect(emptyRing.strokeDashoffset).toBeCloseTo(emptyRing.circumference, 3);

    const halfRing = getCircularProgressGeometry(50, 44, 4);
    expect(halfRing.strokeDashoffset).toBeCloseTo(halfRing.circumference * 0.5, 3);

    const fullRing = getCircularProgressGeometry(100, 44, 4);
    expect(fullRing.strokeDashoffset).toBe(0);

    expect(getCircularProgressGeometry(-15).clampedPercent).toBe(0);
    expect(getCircularProgressGeometry(150).clampedPercent).toBe(100);
  });
});

describe("Category daily reading goal progress helpers", () => {
  const refNow = new Date(2026, 10, 30, 14, 0, 0); // Nov 30, 2026 local
  const todayIso = new Date(2026, 10, 30, 9, 0, 0).toISOString();
  const olderIso = new Date(2026, 10, 26, 9, 0, 0).toISOString();

  it("normalizes daily reading goal minutes within 1-120 range", () => {
    expect(normalizeDailyReadingGoalMinutes(undefined)).toBe(5);
    expect(normalizeDailyReadingGoalMinutes(0)).toBe(1);
    expect(normalizeDailyReadingGoalMinutes(10.4)).toBe(10);
    expect(normalizeDailyReadingGoalMinutes(200)).toBe(120);
  });

  it("tracks daily reading goal completion independently per category using today's read & scroll progress", () => {
    const words600 = Array.from({ length: 600 }, (_, i) => `word${i}`).join(" ");
    const words400 = Array.from({ length: 400 }, (_, i) => `word${i}`).join(" ");

    const entries: JournalEntry[] = [
      // Created & marked read today: 600 words at 200 WPM = 3 min
      makeEntry({
        id: "d1",
        category: "Dream",
        timestamp: todayIso,
        content: words600,
        isRead: true,
      }),
      // Older Dream entry scrolled 50% today: 400 * 0.5 / 200 = 1 min
      makeEntry({
        id: "d2",
        category: "Dream",
        timestamp: olderIso,
        content: words400,
        isRead: false,
      }),
      // Older Dream entry read on an earlier day -> must NOT count toward today
      makeEntry({
        id: "d3",
        category: "Dream",
        timestamp: olderIso,
        content: words600,
        isRead: true,
      }),
      // Gratitude entry read today: 600 words at 200 WPM = 3 min
      makeEntry({
        id: "g1",
        category: "Gratitude",
        timestamp: todayIso,
        content: words600,
        isRead: true,
      }),
    ];

    const goals = computeAllCategoryDailyReadingGoals(entries, 5, {
      readingProgressById: { d2: 50 },
      lastReadDateById: { d2: "2026-11-30", d3: "2026-11-26" },
      readingSpeed: "average",
      referenceDate: refNow,
    });

    expect(goals.Dream.completedMinutes).toBe(4);
    expect(goals.Dream.percentComplete).toBe(80);
    expect(goals.Dream.entriesReadToday).toBe(2);
    expect(goals.Dream.isGoalMet).toBe(false);

    expect(goals.Gratitude.completedMinutes).toBe(3);
    expect(goals.Gratitude.percentComplete).toBe(60);
    expect(goals.Gratitude.entriesReadToday).toBe(1);

    expect(goals.SWOT.completedMinutes).toBe(0);
    expect(goals.SWOT.percentComplete).toBe(0);

    // At slow pace (130 WPM), 800 Dream words read takes ~6.15 min > 5 min goal -> 100% met
    const slowDreamGoal = computeCategoryDailyReadingGoalProgress(entries, "Dream", 5, {
      readingProgressById: { d2: 50 },
      lastReadDateById: { d2: "2026-11-30", d3: "2026-11-26" },
      readingSpeed: "slow",
      referenceDate: refNow,
    });
    expect(slowDreamGoal.percentComplete).toBe(100);
    expect(slowDreamGoal.isGoalMet).toBe(true);
  });
});

describe("computeDashboardWellnessGoalsSummary", () => {
  const refNow = new Date(2026, 11, 15, 10, 0, 0); // Dec 15, 2026 local

  function isoDaysAgo(daysAgo: number, hour = 9): string {
    const d = new Date(2026, 11, 15 - daysAgo, hour, 0, 0);
    return d.toISOString();
  }

  it("returns zeroed circular progress metrics when there are no journal entries", () => {
    const summary = computeDashboardWellnessGoalsSummary([], {
      dailyWellnessGoal: 2,
      dailyReadingGoalMinutes: 5,
      readingSpeed: "average",
      referenceDate: refNow,
    });

    expect(summary.reflectionGoal.entriesToday).toBe(0);
    expect(summary.reflectionGoal.targetEntries).toBe(2);
    expect(summary.reflectionGoal.percentComplete).toBe(0);
    expect(summary.readingGoal.completedMinutes).toBe(0);
    expect(summary.readingGoal.percentComplete).toBe(0);
    expect(summary.readingGoal.categoriesMetCount).toBe(0);
    expect(summary.weeklyConsistencyGoal.activeDaysLast7).toBe(0);
    expect(summary.weeklyConsistencyGoal.percentComplete).toBe(0);
    expect(summary.overallCompletionPercent).toBe(0);
  });

  it("aggregates daily reflection, mindful reading, 7-day consistency, and category reading rings", () => {
    const words600 = Array.from({ length: 600 }, (_, i) => `word${i}`).join(" ");
    const words400 = Array.from({ length: 400 }, (_, i) => `word${i}`).join(" ");

    const entries: JournalEntry[] = [
      // Today: 1 Dream entry (600 words read -> 3 min @ 200 WPM) + 1 Gratitude entry (400 words read -> 2 min @ 200 WPM)
      makeEntry({
        id: "bw-1",
        category: "Dream",
        timestamp: isoDaysAgo(0, 7),
        content: words600,
        isRead: true,
      }),
      makeEntry({
        id: "bw-2",
        category: "Gratitude",
        timestamp: isoDaysAgo(0, 8),
        content: words400,
        isRead: true,
      }),
      // Earlier days in the 7-day window to reach 4/7 days active
      makeEntry({ id: "bw-3", category: "Habit", timestamp: isoDaysAgo(1, 9) }),
      makeEntry({ id: "bw-4", category: "SWOT", timestamp: isoDaysAgo(2, 9) }),
      makeEntry({ id: "bw-5", category: "Calling", timestamp: isoDaysAgo(4, 9) }),
    ];

    const summary = computeDashboardWellnessGoalsSummary(entries, {
      dailyWellnessGoal: 2,
      dailyReadingGoalMinutes: 5,
      readingSpeed: "average",
      referenceDate: refNow,
    });

    // Reflection goal: 2 / 2 entries today -> 100%
    expect(summary.reflectionGoal.entriesToday).toBe(2);
    expect(summary.reflectionGoal.percentComplete).toBe(100);
    expect(summary.reflectionGoal.isGoalMet).toBe(true);

    // Total Mindful Reading: 3 min + 2 min = 5 min / 5 min target -> 100%
    expect(summary.readingGoal.completedMinutes).toBe(5);
    expect(summary.readingGoal.completedMinutesDisplay).toBe("5");
    expect(summary.readingGoal.percentComplete).toBe(100);
    expect(summary.readingGoal.isGoalMet).toBe(true);
    expect(summary.readingGoal.entriesReadToday).toBe(2);
    expect(summary.readingGoal.categoriesMetCount).toBe(0); // Dream 60%, Gratitude 40%

    expect(summary.categoryReadingGoals.Dream.percentComplete).toBe(60);
    expect(summary.categoryReadingGoals.Gratitude.percentComplete).toBe(40);
    expect(summary.categoryReadingGoals.Decision.percentComplete).toBe(0);

    // 7-day consistency: today + 1d ago + 2d ago + 4d ago = 4 of 7 days (57%), 3d streak
    expect(summary.weeklyConsistencyGoal.activeDaysLast7).toBe(4);
    expect(summary.weeklyConsistencyGoal.percentComplete).toBe(57);
    expect(summary.weeklyConsistencyGoal.currentStreak).toBe(3);
    expect(summary.weeklyConsistencyGoal.loggedToday).toBe(true);
    expect(summary.overallCompletionPercent).toBe(Math.round((100 + 100 + 57) / 3));
  });
});





