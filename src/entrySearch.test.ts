import { describe, expect, it } from "vitest";
import {
  EMPTY_DATE_RANGE,
  buildEntrySearchCorpus,
  entryMatchesDateRange,
  extractAvailableTags,
  extractEntryMatchSnippet,
  filterReflectionEntries,
  formatDateRangeLabel,
  resolveDatePresetRange,
  sortEntriesWithFavoritesFirst,
} from "./entrySearch";
import { JournalEntry } from "./types";

const SAMPLE_ENTRIES: JournalEntry[] = [
  {
    id: "e-1",
    timestamp: "2026-11-16T08:00:00.000Z",
    category: "Dream",
    content: "Lucid flight over calm coastal cliffs.",
    sentiment: "positive",
    moodTags: ["#lucid", "#calm"],
    summary: "A peaceful lucid dream.",
  },
  {
    id: "e-2",
    timestamp: "2026-11-15T21:00:00.000Z",
    category: "Gratitude",
    content: "Quiet evening tea after a productive sprint.",
    sentiment: "positive",
    moodTags: ["#grateful", "#reflective"],
    summary: "Grateful for steady focus.",
  },
  {
    id: "e-3",
    timestamp: "2026-11-14T22:00:00.000Z",
    category: "Habit",
    content: "Felt drained after skipping sleep routine.",
    sentiment: "negative",
    moodTags: ["#tired"],
    summary: "Needs earlier wind-down.",
  },
];

describe("Mood tag extraction, full-text search, & multi-select filtering", () => {
  it("filters entries in real time by full-text keywords in entry content", () => {
    const corpusById = new Map(
      SAMPLE_ENTRIES.map((e) => [e.id, buildEntrySearchCorpus(e)])
    );

    const byKeyword = filterReflectionEntries(SAMPLE_ENTRIES, corpusById, {
      searchQuery: "coastal",
      selectedTags: [],
      selectedCategory: "ALL",
      selectedSentiment: "ALL",
    });
    expect(byKeyword.map((e) => e.id)).toEqual(["e-1"]);

    // Multi-word out-of-order content match (case-insensitive)
    const multiWord = filterReflectionEntries(SAMPLE_ENTRIES, corpusById, {
      searchQuery: "TEA SPRINT",
      selectedTags: [],
      selectedCategory: "ALL",
      selectedSentiment: "ALL",
    });
    expect(multiWord.map((e) => e.id)).toEqual(["e-2"]);

    // Summary-only keyword match
    const bySummary = filterReflectionEntries(SAMPLE_ENTRIES, corpusById, {
      searchQuery: "wind-down",
      selectedTags: [],
      selectedCategory: "ALL",
      selectedSentiment: "ALL",
    });
    expect(bySummary.map((e) => e.id)).toEqual(["e-3"]);

    // Cross-field multi-word query spanning content ("tea") and summary ("focus")
    const crossField = filterReflectionEntries(SAMPLE_ENTRIES, corpusById, {
      searchQuery: "tea focus",
      selectedTags: [],
      selectedCategory: "ALL",
      selectedSentiment: "ALL",
    });
    expect(crossField.map((e) => e.id)).toEqual(["e-2"]);

    // Contextual snippet extraction prioritizes primary content text
    const snippet = extractEntryMatchSnippet(SAMPLE_ENTRIES[0], "coastal");
    expect(snippet?.text).toContain("coastal cliffs");
    expect(snippet?.tokens).toEqual(["coastal"]);
  });

  it("extracts unique tags across entries with occurrence counts and preserves selected tags", () => {
    const tags = extractAvailableTags(SAMPLE_ENTRIES, ["#custom-focus"]);
    const tagMap = new Map(tags.map((t) => [t.tag, t.count]));

    expect(tagMap.get("#lucid")).toBe(1);
    expect(tagMap.get("#calm")).toBe(1);
    expect(tagMap.get("#grateful")).toBe(1);
    expect(tagMap.get("#reflective")).toBe(1);
    expect(tagMap.get("#tired")).toBe(1);
    expect(tagMap.has("#custom-focus")).toBe(true);
  });

  it("supports multi-select mood tag filtering combined with category, sentiment, and search", () => {
    const corpusById = new Map(
      SAMPLE_ENTRIES.map((e) => [e.id, buildEntrySearchCorpus(e)])
    );

    // Single mood tag
    const single = filterReflectionEntries(SAMPLE_ENTRIES, corpusById, {
      searchQuery: "",
      selectedTags: ["#calm"],
      selectedCategory: "ALL",
      selectedSentiment: "ALL",
    });
    expect(single.map((e) => e.id)).toEqual(["e-1"]);

    // Multi-select mood tags (#calm + #tired)
    const multi = filterReflectionEntries(SAMPLE_ENTRIES, corpusById, {
      searchQuery: "",
      selectedTags: ["#calm", "#tired"],
      selectedCategory: "ALL",
      selectedSentiment: "ALL",
    });
    expect(multi.map((e) => e.id)).toEqual(["e-1", "e-3"]);

    // Combined with sentiment filter
    const combined = filterReflectionEntries(SAMPLE_ENTRIES, corpusById, {
      searchQuery: "",
      selectedTags: ["#calm", "#tired"],
      selectedCategory: "ALL",
      selectedSentiment: "positive",
    });
    expect(combined.map((e) => e.id)).toEqual(["e-1"]);
  });

  it("pins favorite entries to the top and filters exclusively when favoritesOnly is enabled", () => {
    const withStarred = SAMPLE_ENTRIES.map((e) =>
      e.id === "e-3" ? { ...e, favorite: true } : e
    );
    const corpusById = new Map(
      withStarred.map((e) => [e.id, buildEntrySearchCorpus(e)])
    );

    const pinnedFirst = sortEntriesWithFavoritesFirst(withStarred);
    expect(pinnedFirst.map((e) => e.id)).toEqual(["e-3", "e-1", "e-2"]);

    const allWithPinnedTop = filterReflectionEntries(withStarred, corpusById, {
      searchQuery: "",
      selectedTags: [],
      selectedCategory: "ALL",
      selectedSentiment: "ALL",
    });
    expect(allWithPinnedTop.map((e) => e.id)).toEqual(["e-3", "e-1", "e-2"]);

    const starredOnly = filterReflectionEntries(withStarred, corpusById, {
      searchQuery: "",
      selectedTags: [],
      selectedCategory: "ALL",
      selectedSentiment: "ALL",
      favoritesOnly: true,
    });
    expect(starredOnly.map((e) => e.id)).toEqual(["e-3"]);
  });

  it("resolves time-frame presets accurately and filters entries by specific dates and ranges", () => {
    const refDate = new Date(2026, 10, 19, 12, 0, 0); // Nov 19, 2026 local noon

    expect(resolveDatePresetRange("ALL", refDate)).toEqual(EMPTY_DATE_RANGE);
    expect(resolveDatePresetRange("TODAY", refDate)).toEqual({
      preset: "TODAY",
      startDate: "2026-11-19",
      endDate: "2026-11-19",
    });
    expect(resolveDatePresetRange("LAST_7_DAYS", refDate)).toEqual({
      preset: "LAST_7_DAYS",
      startDate: "2026-11-13",
      endDate: "2026-11-19",
    });
    expect(resolveDatePresetRange("THIS_MONTH", refDate)).toEqual({
      preset: "THIS_MONTH",
      startDate: "2026-11-01",
      endDate: "2026-11-19",
    });
    expect(resolveDatePresetRange("LAST_MONTH", refDate)).toEqual({
      preset: "LAST_MONTH",
      startDate: "2026-10-01",
      endDate: "2026-10-31",
    });

    const datedEntries: JournalEntry[] = [
      { ...SAMPLE_ENTRIES[0], id: "d-1", timestamp: "2026-11-16T12:00:00" },
      { ...SAMPLE_ENTRIES[1], id: "d-2", timestamp: "2026-11-15T12:00:00" },
      { ...SAMPLE_ENTRIES[2], id: "d-3", timestamp: "2026-10-28T12:00:00" },
    ];
    const corpusById = new Map(
      datedEntries.map((e) => [e.id, buildEntrySearchCorpus(e)])
    );

    // Single specific date
    const singleDay = filterReflectionEntries(datedEntries, corpusById, {
      searchQuery: "",
      selectedTags: [],
      selectedCategory: "ALL",
      selectedSentiment: "ALL",
      dateRange: { preset: "CUSTOM", startDate: "2026-11-15", endDate: "2026-11-15" },
    });
    expect(singleDay.map((e) => e.id)).toEqual(["d-2"]);

    // Multi-day custom range (including inverted bounds handled gracefully)
    const customSpan = filterReflectionEntries(datedEntries, corpusById, {
      searchQuery: "",
      selectedTags: [],
      selectedCategory: "ALL",
      selectedSentiment: "ALL",
      dateRange: { preset: "CUSTOM", startDate: "2026-11-16", endDate: "2026-11-15" },
    });
    expect(customSpan.map((e) => e.id)).toEqual(["d-1", "d-2"]);

    // Last 7 days relative to Nov 19 includes Nov 15 & Nov 16 but excludes Oct 28
    const last7 = filterReflectionEntries(datedEntries, corpusById, {
      searchQuery: "",
      selectedTags: [],
      selectedCategory: "ALL",
      selectedSentiment: "ALL",
      dateRange: resolveDatePresetRange("LAST_7_DAYS", refDate),
    });
    expect(last7.map((e) => e.id)).toEqual(["d-1", "d-2"]);

    // Open-ended start date + invalid timestamp handling
    expect(
      entryMatchesDateRange("2026-11-15T12:00:00", {
        preset: "CUSTOM",
        startDate: "2026-11-01",
        endDate: "",
      })
    ).toBe(true);
    expect(
      entryMatchesDateRange("not-a-date", {
        preset: "CUSTOM",
        startDate: "2026-11-01",
        endDate: "",
      })
    ).toBe(false);

    // Label formatting
    expect(formatDateRangeLabel(EMPTY_DATE_RANGE)).toBe("All dates");
    expect(
      formatDateRangeLabel({
        preset: "CUSTOM",
        startDate: "2026-11-16",
        endDate: "2026-11-16",
      })
    ).toContain("Nov 16");
    expect(
      formatDateRangeLabel({
        preset: "CUSTOM",
        startDate: "2026-11-10",
        endDate: "2026-11-16",
      })
    ).toBe("Nov 10 – Nov 16");
  });
});
