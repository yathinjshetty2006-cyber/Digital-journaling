import { describe, expect, it } from "vitest";
import {
  JOURNAL_CATEGORIES,
  buildD3MoodDashboardDataset,
  computeEntryMoodIntensity,
} from "./d3MoodAnalytics";
import { JournalEntry } from "./types";

function makeEntry(overrides: Partial<JournalEntry>): JournalEntry {
  return {
    id: overrides.id ?? "entry-1",
    category: overrides.category ?? "Gratitude",
    content: overrides.content ?? "Reflected on a calm morning walk.",
    timestamp: overrides.timestamp ?? "2026-11-17T09:00:00.000Z",
    summary: overrides.summary ?? "Calm reflection.",
    sentiment: overrides.sentiment ?? "positive",
    moodTags: overrides.moodTags ?? ["#calm"],
    ...overrides,
  };
}

describe("computeEntryMoodIntensity", () => {
  it("maps base sentiment scores and blends Dream intensity accurately", () => {
    const posPlain = makeEntry({ sentiment: "positive", category: "Gratitude" });
    const neuPlain = makeEntry({ sentiment: "neutral", category: "Decision" });
    const negPlain = makeEntry({ sentiment: "negative", category: "Decision" });

    expect(computeEntryMoodIntensity(posPlain)).toBe(8.2);
    expect(computeEntryMoodIntensity(neuPlain)).toBe(5.4);
    expect(computeEntryMoodIntensity(negPlain)).toBe(2.8);

    const vividPositiveDream = makeEntry({
      category: "Dream",
      sentiment: "positive",
      dreamDetails: {
        title: "Soaring Above Clouds",
        timeWokeUp: "06:30",
        sleepQuality: "excellent",
        dreamCategory: "lucid",
        keyEmotions: ["joy", "wonder"],
        symbols: "sky, wings",
        meaningReflection: "Felt completely free.",
        lucidityLevel: "fully",
        intensity: 10,
      },
    });
    expect(computeEntryMoodIntensity(vividPositiveDream)).toBe(9.0);

    const intenseNegativeDream = makeEntry({
      category: "Dream",
      sentiment: "negative",
      dreamDetails: {
        title: "Endless Corridor",
        timeWokeUp: "05:15",
        sleepQuality: "poor",
        dreamCategory: "nightmare",
        keyEmotions: ["fear"],
        symbols: "wall, shadow",
        meaningReflection: "Felt trapped.",
        lucidityLevel: "not",
        intensity: 10,
      },
    });
    expect(computeEntryMoodIntensity(intenseNegativeDream)).toBe(4.5);
  });

  it("incorporates Calling stability, SWOT ratio, and Habit energy levels", () => {
    const calling = makeEntry({
      category: "Calling",
      sentiment: "neutral",
      callingDetails: {
        purpose: "Build meaningful tools",
        identityComparison: [],
        emotionalTracker: [],
        callingSignals: "Deep curiosity",
        lifeAlignment: 9,
        mentalClarity: 8,
        emotionalStability: 10,
        purposeDirection: 9,
        disciplineConsistency: 8,
        reflectionQuestions: [],
        nextStep: "Ship daily progress",
      },
    });
    expect(computeEntryMoodIntensity(calling)).toBe(7.7);

    const swot = makeEntry({
      category: "SWOT",
      sentiment: "positive",
      swotDetails: {
        objective: "Launch project",
        strengths: ["Focus"],
        weaknesses: [],
        opportunities: ["Launch"],
        threats: [],
        strengthLevel: 8,
        weaknessImpact: 2,
        opportunityPotential: 9,
        threatSeverity: 1,
        reflection: "Strong positioning.",
        actionPlan: [],
      },
    });
    expect(computeEntryMoodIntensity(swot)).toBe(8.5);

    const habit = makeEntry({
      category: "Habit",
      sentiment: "neutral",
      habitDetails: {
        habitName: "Reading",
        triggerAnalysis: [],
        weeklyVisualization: [
          { day: "Mon", energy: "high", focus: "high", mood: "high", discipline: "high" },
          { day: "Tue", energy: "high", focus: "high", mood: "high", discipline: "high" },
        ],
        insight: "Morning habit boosted baseline mood.",
      },
    });
    expect(computeEntryMoodIntensity(habit)).toBe(7.2);
  });
});

describe("buildD3MoodDashboardDataset", () => {
  it("returns a 7-day demo fallback covering all 6 journal categories when entries are empty", () => {
    const now = new Date(2026, 10, 17, 12, 0, 0);
    const dataset = buildD3MoodDashboardDataset([], now);

    expect(dataset.isDemo).toBe(true);
    expect(dataset.sevenDayTrend).toHaveLength(7);
    expect(dataset.categoryDistribution7d.map((r) => r.category).sort()).toEqual(
      [...JOURNAL_CATEGORIES].sort()
    );
    expect(dataset.avgSevenDayIntensity).toBeGreaterThan(5);
  });

  it("computes 7-day daily intensity, 3-day rolling average, and category sentiment distribution from live entries", () => {
    const now = new Date(2026, 10, 17, 14, 0, 0);
    const daysAgoIso = (days: number, hour = 10) => {
      const d = new Date(now);
      d.setDate(now.getDate() - days);
      d.setHours(hour, 0, 0, 0);
      return d.toISOString();
    };

    const entries: JournalEntry[] = [
      makeEntry({
        id: "e1",
        category: "Gratitude",
        sentiment: "positive",
        moodTags: ["#grateful", "Calm"],
        timestamp: daysAgoIso(0, 9),
      }),
      makeEntry({
        id: "e2",
        category: "Gratitude",
        sentiment: "positive",
        moodTags: ["#grateful"],
        timestamp: daysAgoIso(0, 11),
      }),
      makeEntry({
        id: "e3",
        category: "SWOT",
        sentiment: "negative",
        moodTags: ["#tense"],
        timestamp: daysAgoIso(2, 10),
      }),
      makeEntry({
        id: "e4",
        category: "Dream",
        sentiment: "neutral",
        moodTags: ["#lucid"],
        timestamp: daysAgoIso(6, 8),
      }),
      // Older than 7 days: should be excluded from 7d trend/distribution, included in All-Time
      makeEntry({
        id: "e-old",
        category: "Calling",
        sentiment: "positive",
        moodTags: ["#purpose"],
        timestamp: daysAgoIso(15, 10),
      }),
    ];

    const dataset = buildD3MoodDashboardDataset(entries, now);

    expect(dataset.isDemo).toBe(false);
    expect(dataset.sevenDayTrend).toHaveLength(7);

    // Day 0 (6 days ago): Dream neutral (5.4)
    expect(dataset.sevenDayTrend[0].entryCount).toBe(1);
    expect(dataset.sevenDayTrend[0].intensity).toBe(5.4);
    expect(dataset.sevenDayTrend[0].topCategory).toBe("Dream");
    expect(dataset.sevenDayTrend[0].topTag).toBe("#lucid");

    // Day 4 (2 days ago): SWOT negative (2.8)
    expect(dataset.sevenDayTrend[4].entryCount).toBe(1);
    expect(dataset.sevenDayTrend[4].intensity).toBe(2.8);
    expect(dataset.sevenDayTrend[4].negative).toBe(1);

    // Day 6 (today): 2 Gratitude positives (8.2)
    const todayPoint = dataset.sevenDayTrend[6];
    expect(todayPoint.entryCount).toBe(2);
    expect(todayPoint.intensity).toBe(8.2);
    expect(todayPoint.positive).toBe(2);
    expect(todayPoint.topCategory).toBe("Gratitude");
    expect(todayPoint.topTag).toBe("#grateful");
    // Rolling 3-day window includes day 4 (2.8) and day 6 (8.2) -> (2.8 + 8.2)/2 = 5.5
    expect(todayPoint.rollingIntensity).toBe(5.5);

    // 7d vs All-Time distribution check for Calling
    const calling7d = dataset.categoryDistribution7d.find((c) => c.category === "Calling");
    const callingAll = dataset.categoryDistributionAll.find((c) => c.category === "Calling");
    expect(calling7d?.total).toBe(0);
    expect(callingAll?.total).toBe(1);
    expect(callingAll?.positive).toBe(1);
    expect(callingAll?.topTags).toEqual(["#purpose"]);

    const gratitude7d = dataset.categoryDistribution7d.find((c) => c.category === "Gratitude");
    expect(gratitude7d?.positive).toBe(2);
    expect(gratitude7d?.total).toBe(2);
    expect(dataset.dominantCategory).toBe("Gratitude");
  });
});
