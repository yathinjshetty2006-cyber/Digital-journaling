import { describe, expect, it } from "vitest";
import { countEntryWords, estimateEntryReadingTime, hasGeneratedSummary } from "./utils";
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
