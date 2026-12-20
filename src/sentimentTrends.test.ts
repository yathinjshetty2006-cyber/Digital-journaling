import { describe, expect, it } from "vitest";
import {
  buildDailySentimentTrends,
  computeEntrySentimentPolarity,
  computeEntrySentimentScore,
} from "./sentimentTrends";
import { JournalEntry } from "./types";

function makeEntry(overrides: Partial<JournalEntry>): JournalEntry {
  return {
    id: overrides.id ?? "entry-1",
    category: overrides.category ?? "Gratitude",
    content: overrides.content ?? "Daily reflection notes.",
    timestamp: overrides.timestamp ?? "2026-11-28T10:00:00.000Z",
    summary: overrides.summary ?? "Summary",
    sentiment: overrides.sentiment ?? "neutral",
    moodTags: overrides.moodTags ?? [],
    ...overrides,
  };
}

describe("sentimentTrends", () => {
  it("maps entry sentiment to 1-10 score and -1..+1 polarity", () => {
    expect(computeEntrySentimentScore({ sentiment: "positive" })).toBe(9);
    expect(computeEntrySentimentScore({ sentiment: "neutral" })).toBe(5);
    expect(computeEntrySentimentScore({ sentiment: "negative" })).toBe(2);

    expect(computeEntrySentimentPolarity({ sentiment: "positive" })).toBe(1);
    expect(computeEntrySentimentPolarity({ sentiment: "neutral" })).toBe(0);
    expect(computeEntrySentimentPolarity({ sentiment: "negative" })).toBe(-1);
  });

  it("returns 30-day demo trajectory when no entries exist", () => {
    const now = new Date(2026, 10, 28, 12, 0, 0);
    const dataset = buildDailySentimentTrends([], "30d", now);

    expect(dataset.summary.isDemo).toBe(true);
    expect(dataset.points).toHaveLength(30);
    expect(dataset.summary.activeDays).toBe(30);
    expect(dataset.summary.peakScore).toBe(8.9);
    expect(dataset.summary.peakPolarity).not.toBeNull();
    expect(dataset.summary.avgScore).toBeGreaterThan(5);
  });

  it("computes daily average sentiment scores over the last 30 days and keeps unlogged days null", () => {
    const now = new Date(2026, 10, 28, 14, 0, 0);
    const daysAgoIso = (days: number, hour = 10) => {
      const d = new Date(now);
      d.setDate(now.getDate() - days);
      d.setHours(hour, 0, 0, 0);
      return d.toISOString();
    };

    const entries: JournalEntry[] = [
      // 29 days ago (boundary included): 1 negative -> score 2, polarity -1
      makeEntry({
        id: "old-boundary",
        sentiment: "negative",
        moodTags: ["#stressed"],
        timestamp: daysAgoIso(29, 9),
      }),
      // 30 days ago (outside 30d window): should be excluded from 30d, included in all
      makeEntry({
        id: "outside-30d",
        sentiment: "positive",
        moodTags: ["#archived"],
        timestamp: daysAgoIso(30, 9),
      }),
      // 1 day ago: 1 positive (9) + 1 neutral (5) -> daily avg 7.0, polarity +0.5
      makeEntry({
        id: "yesterday-1",
        sentiment: "positive",
        moodTags: ["Calm"],
        timestamp: daysAgoIso(1, 9),
      }),
      makeEntry({
        id: "yesterday-2",
        sentiment: "neutral",
        moodTags: ["#calm"],
        timestamp: daysAgoIso(1, 18),
      }),
      // Today: 2 positive (9, 9) + 1 negative (2) -> daily avg 6.7, polarity +0.33
      makeEntry({
        id: "today-1",
        sentiment: "positive",
        moodTags: ["Grateful"],
        timestamp: daysAgoIso(0, 8),
      }),
      makeEntry({
        id: "today-2",
        sentiment: "positive",
        moodTags: ["Inspired"],
        timestamp: daysAgoIso(0, 12),
      }),
      makeEntry({
        id: "today-3",
        sentiment: "negative",
        moodTags: ["Tired"],
        timestamp: daysAgoIso(0, 21),
      }),
    ];

    const dataset30d = buildDailySentimentTrends(entries, "30d", now);

    expect(dataset30d.summary.isDemo).toBe(false);
    expect(dataset30d.points).toHaveLength(30);
    expect(dataset30d.summary.activeDays).toBe(3);
    expect(dataset30d.summary.totalDays).toBe(30);

    // Day 0 (29 days ago)
    expect(dataset30d.points[0].hasLog).toBe(true);
    expect(dataset30d.points[0].score).toBe(2);
    expect(dataset30d.points[0].polarity).toBe(-1);

    // Day 15 (14 days ago - unlogged) must be null, never fabricated as 5.0
    expect(dataset30d.points[15].hasLog).toBe(false);
    expect(dataset30d.points[15].score).toBeNull();
    expect(dataset30d.points[15].polarity).toBeNull();
    expect(dataset30d.points[15].rollingScore).toBeNull();

    // Yesterday (index 28)
    const yesterdayPt = dataset30d.points[28];
    expect(yesterdayPt.score).toBe(7);
    expect(yesterdayPt.polarity).toBe(0.5);
    expect(yesterdayPt.tags).toEqual(["calm"]);

    // Today (index 29)
    const todayPt = dataset30d.points[29];
    expect(todayPt.score).toBe(6.7);
    expect(todayPt.polarity).toBe(0.33);
    expect(todayPt.total).toBe(3);
    // 3-day rolling average across yesterday (7) and today (6.7) -> (7 + 6.7) / 2 = 6.85 -> 6.8
    expect(todayPt.rollingScore).toBe(6.8);

    // Overall summary reflects actual 3 logged days in 30d window
    expect(dataset30d.summary.avgScore).toBe(5.2); // (2 + 7 + 6.7) / 3 = 5.23 -> 5.2
    expect(dataset30d.summary.peakScore).toBe(7);
    expect(dataset30d.summary.peakPolarity).toBe(0.5);
    expect(dataset30d.summary.lowestScore).toBe(2);
    expect(dataset30d.summary.dominantMood).toBe("calm");
    expect(dataset30d.summary.trendDelta).toBe(4.8); // second half avg (6.85) - first (2) = 4.85 -> 4.8

    // All-time includes the entry from 30 days ago
    const datasetAll = buildDailySentimentTrends(entries, "all", now);
    expect(datasetAll.summary.activeDays).toBe(4);
    expect(datasetAll.summary.peakScore).toBe(9);
    expect(datasetAll.summary.peakPolarity).toBe(1);
  });

  it("handles entries that all fall outside the 30-day window without fabricating scores", () => {
    const now = new Date(2026, 10, 28, 12, 0, 0);
    const oldDate = new Date(now);
    oldDate.setDate(now.getDate() - 45);

    const dataset = buildDailySentimentTrends(
      [
        makeEntry({
          id: "very-old",
          sentiment: "positive",
          timestamp: oldDate.toISOString(),
        }),
      ],
      "30d",
      now
    );

    expect(dataset.summary.isDemo).toBe(false);
    expect(dataset.summary.activeDays).toBe(0);
    expect(dataset.summary.avgScore).toBeNull();
    expect(dataset.summary.peakScore).toBeNull();
    expect(dataset.summary.peakPolarity).toBeNull();
    expect(dataset.summary.trendDelta).toBeNull();
    expect(dataset.points.every((p) => p.score === null && !p.hasLog)).toBe(true);
  });
});
