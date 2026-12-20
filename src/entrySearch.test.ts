import { describe, expect, it } from "vitest";
import {
  EMPTY_DATE_RANGE,
  buildEntrySearchCorpus,
  computeSearchRelevanceScore,
  computeVisibleMoodTagDistribution,
  entryMatchesDateRange,
  extractAvailableTags,
  extractEntryMatchSnippet,
  extractSearchTokens,
  filterReflectionEntries,
  filterTagOptions,
  formatDateRangeLabel,
  getEntryDisplayTitle,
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

    // Mood tag matching via text input (both with '#' and bare word, case-insensitive)
    const byHashedTag = filterReflectionEntries(SAMPLE_ENTRIES, corpusById, {
      searchQuery: "#CALM",
      selectedTags: [],
      selectedCategory: "ALL",
      selectedSentiment: "ALL",
    });
    expect(byHashedTag.map((e) => e.id)).toEqual(["e-1"]);

    const byBareMoodTag = filterReflectionEntries(SAMPLE_ENTRIES, corpusById, {
      searchQuery: "reflective",
      selectedTags: [],
      selectedCategory: "ALL",
      selectedSentiment: "ALL",
    });
    expect(byBareMoodTag.map((e) => e.id)).toEqual(["e-2"]);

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

  it("filters long mood tag lists via quick-search with or without leading '#' case-insensitively", () => {
    const manyTags = [
      { tag: "#calm", count: 5 },
      { tag: "#clarity", count: 3 },
      { tag: "#reflective", count: 4 },
      { tag: "#energized", count: 2 },
      { tag: "#grateful", count: 6 },
    ];

    expect(filterTagOptions(manyTags, "")).toEqual(manyTags);
    expect(filterTagOptions(manyTags, "cl").map((t) => t.tag)).toEqual(["#clarity"]);
    expect(filterTagOptions(manyTags, "#CAL").map((t) => t.tag)).toEqual(["#calm"]);
    expect(filterTagOptions(manyTags, "  REFLECT ").map((t) => t.tag)).toEqual(["#reflective"]);
    expect(filterTagOptions(manyTags, "nonexistent")).toEqual([]);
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

    // Open-ended start/end dates + epoch ms timestamp + invalid timestamp handling
    expect(
      entryMatchesDateRange("2026-11-15T12:00:00", {
        preset: "CUSTOM",
        startDate: "2026-11-01",
        endDate: "",
      })
    ).toBe(true);
    expect(
      entryMatchesDateRange("2026-11-15T12:00:00", {
        preset: "CUSTOM",
        startDate: "",
        endDate: "2026-11-14",
      })
    ).toBe(false);
    expect(
      entryMatchesDateRange(String(new Date(2026, 10, 15, 12, 0, 0).getTime()), {
        preset: "CUSTOM",
        startDate: "2026-11-15",
        endDate: "2026-11-15",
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

  it("matches entries by dynamic display titles and combined title + content queries in real time", () => {
    const titledEntries: JournalEntry[] = [
      {
        ...SAMPLE_ENTRIES[0],
        id: "t-dream",
        category: "Dream",
        content: "Gliding silently above misty pines.",
        dreamDetails: {
          title: "Emerald Ridge Horizon",
          timeWokeUp: "06:30",
          sleepQuality: "good",
          dreamCategory: "lucid",
          keyEmotions: ["calm"],
          symbols: "pines",
          meaningReflection: "Sense of freedom",
          lucidityLevel: "fully",
          intensity: 7,
        },
      },
      {
        ...SAMPLE_ENTRIES[1],
        id: "t-decision",
        category: "Decision",
        content: "Evaluating remote engineering role tradeoffs.",
        decisionDetails: {
          decisionTitle: "Relocate to Kyoto",
          optionsComparison: [],
          decisionHeatmap: [],
          finalReflection: "Values alignment matters most.",
        },
      },
      {
        ...SAMPLE_ENTRIES[2],
        id: "t-habit",
        category: "Habit",
        content: "Consistent sunrise hydration kept focus steady.",
        habitDetails: {
          habitName: "Morning Hydration Protocol",
          triggerAnalysis: [],
          weeklyVisualization: [],
          insight: "Anchor to coffee prep.",
        },
      },
    ];

    expect(getEntryDisplayTitle(titledEntries[0])).toBe("Dream: Emerald Ridge Horizon");
    expect(getEntryDisplayTitle(titledEntries[1])).toBe("Decision: Relocate to Kyoto");
    expect(getEntryDisplayTitle(titledEntries[2])).toBe("Habit Loop: Morning Hydration Protocol");
    expect(extractSearchTokens("  Kyoto  #calm ")).toEqual(["kyoto", "calm"]);

    const corpusById = new Map(
      titledEntries.map((e) => [e.id, buildEntrySearchCorpus(e)])
    );

    // Title-only match
    expect(
      filterReflectionEntries(titledEntries, corpusById, {
        searchQuery: "Kyoto",
        selectedTags: [],
        selectedCategory: "ALL",
        selectedSentiment: "ALL",
      }).map((e) => e.id)
    ).toEqual(["t-decision"]);

    // Partial title prefix match
    expect(
      filterReflectionEntries(titledEntries, corpusById, {
        searchQuery: "Emerald",
        selectedTags: [],
        selectedCategory: "ALL",
        selectedSentiment: "ALL",
      }).map((e) => e.id)
    ).toEqual(["t-dream"]);

    // Combined title ("Hydration") + content ("sunrise") match
    expect(
      filterReflectionEntries(titledEntries, corpusById, {
        searchQuery: "Hydration sunrise",
        selectedTags: [],
        selectedCategory: "ALL",
        selectedSentiment: "ALL",
      }).map((e) => e.id)
    ).toEqual(["t-habit"]);
  });

  it("sorts entries chronologically by 'newest' or 'oldest' while keeping pinned favorites first", () => {
    const unordered: JournalEntry[] = [
      SAMPLE_ENTRIES[1], // 2026-11-15
      SAMPLE_ENTRIES[2], // 2026-11-14 (oldest)
      SAMPLE_ENTRIES[0], // 2026-11-16 (newest)
    ];
    const corpusById = new Map(
      unordered.map((e) => [e.id, buildEntrySearchCorpus(e)])
    );

    const newestFirst = filterReflectionEntries(unordered, corpusById, {
      searchQuery: "",
      selectedTags: [],
      selectedCategory: "ALL",
      selectedSentiment: "ALL",
      sortOrder: "newest",
    });
    expect(newestFirst.map((e) => e.id)).toEqual(["e-1", "e-2", "e-3"]);

    const oldestFirst = filterReflectionEntries(unordered, corpusById, {
      searchQuery: "",
      selectedTags: [],
      selectedCategory: "ALL",
      selectedSentiment: "ALL",
      sortOrder: "oldest",
    });
    expect(oldestFirst.map((e) => e.id)).toEqual(["e-3", "e-2", "e-1"]);

    // With e-2 starred, starred stays pinned first while both groups respect sortOrder
    const withStarred = unordered.map((e) =>
      e.id === "e-2" ? { ...e, favorite: true } : e
    );
    expect(sortEntriesWithFavoritesFirst(withStarred, "oldest").map((e) => e.id)).toEqual([
      "e-2",
      "e-3",
      "e-1",
    ]);
    expect(sortEntriesWithFavoritesFirst(withStarred, "newest").map((e) => e.id)).toEqual([
      "e-2",
      "e-1",
      "e-3",
    ]);
  });

  it("matches and extracts snippets from nested entry details across modules", () => {
    const detailedEntries: JournalEntry[] = [
      {
        ...SAMPLE_ENTRIES[0],
        id: "det-dream",
        category: "Dream",
        content: "Brief morning note.",
        summary: "Short note.",
        dreamDetails: {
          title: "Lighthouse",
          timeWokeUp: "06:00",
          sleepQuality: "good",
          dreamCategory: "lucid",
          keyEmotions: ["calm"],
          symbols: "lantern",
          places: "Nordic fjord observatory",
          meaningReflection: "Clarity in uncertainty",
          lucidityLevel: "fully",
          intensity: 8,
        },
      },
      {
        ...SAMPLE_ENTRIES[1],
        id: "det-decision",
        category: "Decision",
        content: "Reviewing next year plans.",
        summary: "Career crossroads.",
        decisionDetails: {
          decisionTitle: "Sabbatical Choice",
          optionsComparison: [
            {
              id: "opt-1",
              option: "Coastal fellowship",
              benefits: "Deep research mentorship",
              risks: "Temporary relocation",
              longTermImpact: "Strong portfolio",
              emotionalFeeling: "energized",
            },
          ],
          decisionHeatmap: [],
          finalReflection: "Lean into growth.",
        },
      },
    ];

    const corpusById = new Map(
      detailedEntries.map((e) => [e.id, buildEntrySearchCorpus(e)])
    );

    const byDreamPlace = filterReflectionEntries(detailedEntries, corpusById, {
      searchQuery: "fjord",
      selectedTags: [],
      selectedCategory: "ALL",
      selectedSentiment: "ALL",
    });
    expect(byDreamPlace.map((e) => e.id)).toEqual(["det-dream"]);
    expect(extractEntryMatchSnippet(detailedEntries[0], "fjord")?.text).toContain(
      "Nordic fjord observatory"
    );

    const byDecisionBenefits = filterReflectionEntries(detailedEntries, corpusById, {
      searchQuery: "mentorship",
      selectedTags: [],
      selectedCategory: "ALL",
      selectedSentiment: "ALL",
    });
    expect(byDecisionBenefits.map((e) => e.id)).toEqual(["det-decision"]);
    expect(
      extractEntryMatchSnippet(detailedEntries[1], "mentorship")?.text
    ).toContain("Deep research mentorship");
  });

  it("pins Read Later bookmarked entries to the top and filters exclusively when readLaterOnly is enabled", () => {
    const withBookmarked = SAMPLE_ENTRIES.map((e) =>
      e.id === "e-3" ? { ...e, readLater: true } : e
    );
    const corpusById = new Map(
      withBookmarked.map((e) => [e.id, buildEntrySearchCorpus(e)])
    );

    const pinnedFirst = sortEntriesWithFavoritesFirst(withBookmarked, "newest");
    expect(pinnedFirst.map((e) => e.id)).toEqual(["e-3", "e-1", "e-2"]);

    const bookmarkedOnly = filterReflectionEntries(withBookmarked, corpusById, {
      searchQuery: "",
      selectedTags: [],
      selectedCategory: "ALL",
      selectedSentiment: "ALL",
      readLaterOnly: true,
    });
    expect(bookmarkedOnly.map((e) => e.id)).toEqual(["e-3"]);
  });

  it("filters to only unread entries when unreadOnly is enabled across explicit and legacy entries", () => {
    const withReadStatus: JournalEntry[] = [
      { ...SAMPLE_ENTRIES[0], isRead: true },
      { ...SAMPLE_ENTRIES[1], isRead: false, readLater: true },
      { ...SAMPLE_ENTRIES[2] }, // legacy/undefined isRead counts as unread
    ];
    const corpusById = new Map(
      withReadStatus.map((e) => [e.id, buildEntrySearchCorpus(e)])
    );

    const unreadEntries = filterReflectionEntries(withReadStatus, corpusById, {
      searchQuery: "",
      selectedTags: [],
      selectedCategory: "ALL",
      selectedSentiment: "ALL",
      unreadOnly: true,
    });
    expect(unreadEntries.map((e) => e.id)).toEqual(["e-2", "e-3"]);

    const unreadReadLaterMatches = filterReflectionEntries(withReadStatus, corpusById, {
      searchQuery: "tea",
      selectedTags: [],
      selectedCategory: "ALL",
      selectedSentiment: "ALL",
      readLaterOnly: true,
      unreadOnly: true,
    });
    expect(unreadReadLaterMatches.map((e) => e.id)).toEqual(["e-2"]);
  });

  it("computes mood tag distribution, sentiment breakdown, and topLimit summary for visible entries", () => {
    expect(computeVisibleMoodTagDistribution([])).toEqual({
      visibleEntryCount: 0,
      taggedEntryCount: 0,
      untaggedEntryCount: 0,
      uniqueTagCount: 0,
      totalTagMentions: 0,
      topTag: null,
      items: [],
      otherMentions: 0,
      otherSharePct: 0,
    });

    const visibleEntries: JournalEntry[] = [
      {
        id: "v-1",
        timestamp: "2026-11-20T09:00:00.000Z",
        category: "Gratitude",
        content: "Morning coffee.",
        summary: "Calm start.",
        sentiment: "positive",
        moodTags: ["#calm", "Calm", "#grateful"],
      },
      {
        id: "v-2",
        timestamp: "2026-11-21T09:00:00.000Z",
        category: "Decision",
        content: "Weighing options.",
        summary: "Clear thinking.",
        sentiment: "neutral",
        moodTags: ["calm", "#focused"],
      },
      {
        id: "v-3",
        timestamp: "2026-11-22T09:00:00.000Z",
        category: "Habit",
        content: "Late evening slump.",
        summary: "Low energy.",
        sentiment: "negative",
        moodTags: ["#tired", "#calm"],
      },
      {
        id: "v-4",
        timestamp: "2026-11-23T09:00:00.000Z",
        category: "Dream",
        content: "No tags assigned here.",
        summary: "Brief dream note.",
        sentiment: "neutral",
        moodTags: ["", "#"],
      },
    ];

    const summary = computeVisibleMoodTagDistribution(visibleEntries, 2);
    expect(summary.visibleEntryCount).toBe(4);
    expect(summary.taggedEntryCount).toBe(3);
    expect(summary.untaggedEntryCount).toBe(1);
    expect(summary.uniqueTagCount).toBe(4);
    expect(summary.totalTagMentions).toBe(6);
    expect(summary.topTag).toBe("#calm");
    expect(summary.otherMentions).toBe(2);
    expect(summary.otherSharePct).toBe(33);

    expect(summary.items).toEqual([
      {
        tag: "#calm",
        count: 3,
        mentionSharePct: 50,
        entrySharePct: 75,
        barWidthPct: 100,
        positive: 1,
        neutral: 1,
        negative: 1,
        dominantSentiment: "neutral",
      },
      {
        tag: "#focused",
        count: 1,
        mentionSharePct: 17,
        entrySharePct: 25,
        barWidthPct: 33,
        positive: 0,
        neutral: 1,
        negative: 0,
        dominantSentiment: "neutral",
      },
    ]);
  });

  it("orders entries by 'Most Relevant' based on search term weight, phrase match, and frequency", () => {
    const relevanceEntries: JournalEntry[] = [
      {
        id: "rel-single-content",
        timestamp: "2026-11-23T10:00:00.000Z", // newest timestamp, but weak single mention
        category: "Gratitude",
        content: "Took a brief pause to regain focus after lunch.",
        summary: "Afternoon reset.",
        sentiment: "neutral",
        moodTags: ["#calm"],
      },
      {
        id: "rel-multi-content",
        timestamp: "2026-11-20T10:00:00.000Z",
        category: "Habit",
        content: "Deep focus blocks protect focus. Morning focus felt effortless without notifications.",
        summary: "Focus discipline improved.",
        sentiment: "positive",
        moodTags: ["#focused"],
      },
      {
        id: "rel-title-exact",
        timestamp: "2026-11-18T10:00:00.000Z", // oldest timestamp, but strong title + summary + content match
        category: "Decision",
        content: "Committed to deep focus mornings before checking messages.",
        summary: "Building a sustainable deep focus routine.",
        sentiment: "positive",
        moodTags: ["#clarity"],
        decisionDetails: {
          decisionTitle: "Deep Focus Morning Protocol",
          optionsComparison: [],
          decisionHeatmap: [],
          finalReflection: "Protect uninterrupted creative hours.",
        },
      },
    ];

    const corpusById = new Map(
      relevanceEntries.map((e) => [e.id, buildEntrySearchCorpus(e)])
    );

    const ranked = filterReflectionEntries(relevanceEntries, corpusById, {
      searchQuery: "deep focus",
      selectedTags: [],
      selectedCategory: "ALL",
      selectedSentiment: "ALL",
      sortOrder: "relevant",
    });

    expect(ranked.map((e) => e.id)).toEqual([
      "rel-title-exact",
      "rel-multi-content",
    ]);

    const singleFocusRanked = filterReflectionEntries(relevanceEntries, corpusById, {
      searchQuery: "focus",
      selectedTags: [],
      selectedCategory: "ALL",
      selectedSentiment: "ALL",
      sortOrder: "relevant",
    });
    expect(singleFocusRanked.map((e) => e.id)).toEqual([
      "rel-title-exact",
      "rel-multi-content",
      "rel-single-content",
    ]);

    expect(computeSearchRelevanceScore(relevanceEntries[2], "deep focus")).toBeGreaterThan(
      computeSearchRelevanceScore(relevanceEntries[1], "deep focus")
    );

    // Without a search query, 'relevant' gracefully falls back to newest-first
    const fallbackNewest = filterReflectionEntries(relevanceEntries, corpusById, {
      searchQuery: "",
      selectedTags: [],
      selectedCategory: "ALL",
      selectedSentiment: "ALL",
      sortOrder: "relevant",
    });
    expect(fallbackNewest.map((e) => e.id)).toEqual([
      "rel-single-content",
      "rel-multi-content",
      "rel-title-exact",
    ]);
  });
});
