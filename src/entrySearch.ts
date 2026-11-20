import { JournalCategory, JournalEntry } from "./types";

export type SentimentFilter = "ALL" | "positive" | "neutral" | "negative";
export type CategoryFilter = "ALL" | JournalCategory;

export type DatePresetId =
  | "ALL"
  | "TODAY"
  | "LAST_7_DAYS"
  | "LAST_30_DAYS"
  | "THIS_MONTH"
  | "LAST_MONTH"
  | "CUSTOM";

export interface DateRangeFilter {
  preset: DatePresetId;
  startDate: string; // Local YYYY-MM-DD or ""
  endDate: string; // Local YYYY-MM-DD or ""
}

export const EMPTY_DATE_RANGE: DateRangeFilter = {
  preset: "ALL",
  startDate: "",
  endDate: "",
};

export interface ReflectionFilterCriteria {
  searchQuery: string;
  selectedTags: string[];
  selectedCategory: CategoryFilter;
  selectedSentiment: SentimentFilter;
  favoritesOnly?: boolean;
  dateRange?: DateRangeFilter;
}

export interface TagOption {
  tag: string;
  count: number;
}

/**
 * Normalizes mood tags to lowercase with a single leading '#' so tags like
 * "Lucid", "#lucid", and " #LUCID " resolve to the same canonical filter key.
 */
export function normalizeTag(rawTag: string): string {
  const trimmed = rawTag.trim().toLowerCase();
  if (!trimmed) return "";
  return trimmed.startsWith("#") ? trimmed : `#${trimmed}`;
}

/**
 * Builds a comprehensive lowercase search corpus spanning main narrative text,
 * AI summaries, mood tags, dynamic titles, timestamps, and all structured
 * fields across every journal category module.
 */
export function buildEntrySearchCorpus(entry: JournalEntry): string {
  const segments: Array<string | number | undefined | null> = [
    entry.category,
    entry.sentiment,
    entry.content,
    entry.summary,
    entry.moodEmoji,
  ];

  // Include formatted date strings so month/weekday searches also work naturally
  if (entry.timestamp) {
    const parsed = new Date(entry.timestamp);
    if (!Number.isNaN(parsed.getTime())) {
      segments.push(
        parsed.toLocaleDateString("en-US", {
          weekday: "long",
          year: "numeric",
          month: "long",
          day: "numeric",
        })
      );
    }
  }

  // Dynamic card titles rendered on EntryCard
  if (entry.category === "Dream" && entry.dreamDetails?.title) {
    segments.push(`Dream: ${entry.dreamDetails.title}`);
  } else if (entry.category === "SWOT" && entry.swotDetails?.objective) {
    segments.push(`Strategic SWOT: ${entry.swotDetails.objective}`);
  } else if (entry.category === "Decision" && entry.decisionDetails?.decisionTitle) {
    segments.push(`Decision: ${entry.decisionDetails.decisionTitle}`);
  } else if (entry.category === "Calling") {
    segments.push("Present vs Past Calling Analysis");
  } else if (entry.category === "Habit" && entry.habitDetails?.habitName) {
    segments.push(`Habit Loop: ${entry.habitDetails.habitName}`);
  } else if (entry.category === "Gratitude") {
    segments.push("Gratitude Reflection Log");
  }

  // Mood tags (both with '#' and bare word)
  if (entry.moodTags && entry.moodTags.length > 0) {
    for (const raw of entry.moodTags) {
      const normalized = normalizeTag(raw);
      if (normalized) {
        segments.push(normalized, normalized.slice(1));
      }
    }
  }

  // 1. Dream module details
  if (entry.dreamDetails) {
    const d = entry.dreamDetails;
    segments.push(
      d.title,
      d.timeWokeUp,
      d.sleepQuality,
      d.dreamCategory,
      ...(d.keyEmotions || []),
      d.otherEmotion,
      d.symbols,
      d.peopleOrAnimals,
      d.places,
      d.meaningReflection,
      d.lucidityLevel,
      d.realityCheckUsed
    );
  }

  // 2. Gratitude module details
  if (entry.gratitudeDetails) {
    const g = entry.gratitudeDetails;
    segments.push(g.gratefulFor, g.smallWin, g.improvementGoal);
  }

  // 3. SWOT module details
  if (entry.swotDetails) {
    const s = entry.swotDetails;
    segments.push(
      s.objective,
      ...(s.strengths || []),
      ...(s.weaknesses || []),
      ...(s.opportunities || []),
      ...(s.threats || []),
      s.reflection
    );
    if (s.actionPlan) {
      for (const row of s.actionPlan) {
        segments.push(row.problem, row.action, row.deadline, row.status);
      }
    }
  }

  // 4. Calling module details
  if (entry.callingDetails) {
    const c = entry.callingDetails;
    segments.push(c.purpose, c.callingSignals, c.nextStep);
    if (c.identityComparison) {
      for (const row of c.identityComparison) {
        segments.push(row.area, row.pastSelf, row.presentSelf, row.futureDirection);
      }
    }
    if (c.emotionalTracker) {
      for (const row of c.emotionalTracker) {
        segments.push(row.emotion, row.pastFrequency, row.presentFrequency, row.desiredState);
      }
    }
    if (c.reflectionQuestions) {
      for (const qa of c.reflectionQuestions) {
        segments.push(qa.question, qa.answer);
      }
    }
  }

  // 5. Decision module details
  if (entry.decisionDetails) {
    const dec = entry.decisionDetails;
    segments.push(dec.decisionTitle, dec.finalReflection);
    if (dec.optionsComparison) {
      for (const opt of dec.optionsComparison) {
        segments.push(
          opt.option,
          opt.benefits,
          opt.risks,
          opt.longTermImpact,
          opt.emotionalFeeling
        );
      }
    }
    if (dec.decisionHeatmap) {
      for (const factor of dec.decisionHeatmap) {
        segments.push(factor.factor);
      }
    }
  }

  // 6. Habit module details
  if (entry.habitDetails) {
    const h = entry.habitDetails;
    segments.push(h.habitName, h.insight);
    if (h.triggerAnalysis) {
      for (const row of h.triggerAnalysis) {
        segments.push(row.trigger, row.emotion, row.actionTaken, row.result);
      }
    }
    if (h.weeklyVisualization) {
      for (const dayRow of h.weeklyVisualization) {
        segments.push(dayRow.day, dayRow.energy, dayRow.focus, dayRow.mood, dayRow.discipline);
      }
    }
  }

  return segments
    .filter((item): item is string | number => item !== undefined && item !== null && String(item).trim().length > 0)
    .join(" ")
    .toLowerCase();
}

export const DEFAULT_SUGGESTED_MOOD_TAGS: string[] = [
  "#happy",
  "#reflective",
  "#tired",
  "#calm",
  "#grateful",
  "#focused",
  "#lucid",
  "#optimistic",
];

/**
 * Aggregates unique normalized mood tags across all entries with occurrence counts,
 * preserving any currently active selected tags and popular suggested mood tags
 * (such as '#happy', '#reflective', '#tired') so they are readily selectable.
 */
export function extractAvailableTags(
  entries: JournalEntry[],
  selectedTags: string[] = [],
  includeSuggested = true
): TagOption[] {
  const counts = new Map<string, number>();

  if (includeSuggested) {
    for (const suggested of DEFAULT_SUGGESTED_MOOD_TAGS) {
      counts.set(suggested, 0);
    }
  }

  for (const activeTag of selectedTags) {
    const normalized = normalizeTag(activeTag);
    if (normalized && !counts.has(normalized)) {
      counts.set(normalized, 0);
    }
  }

  for (const entry of entries) {
    if (!entry.moodTags || entry.moodTags.length === 0) continue;
    const seenInEntry = new Set<string>();
    for (const rawTag of entry.moodTags) {
      const normalized = normalizeTag(rawTag);
      if (!normalized || seenInEntry.has(normalized)) continue;
      seenInEntry.add(normalized);
      counts.set(normalized, (counts.get(normalized) || 0) + 1);
    }
  }

  return Array.from(counts.entries())
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => {
      // Tags with actual occurrences in entries first, then alphabetical
      if ((b.count > 0 ? 1 : 0) !== (a.count > 0 ? 1 : 0)) {
        return (b.count > 0 ? 1 : 0) - (a.count > 0 ? 1 : 0);
      }
      if (b.count !== a.count) return b.count - a.count;
      return a.tag.localeCompare(b.tag);
    });
}

/**
 * Filters entries using:
 * - Multi-word AND matching across each entry's indexed corpus
 * - Exact category match (when not 'ALL')
 * - Exact sentiment match (when not 'ALL')
 * - Multi-tag OR matching across selected mood tags (matches explicit mood tags or tag mentions)
 */
export function sortEntriesWithFavoritesFirst(entries: JournalEntry[]): JournalEntry[] {
  const starred: JournalEntry[] = [];
  const regular: JournalEntry[] = [];
  for (const entry of entries) {
    if (entry.favorite) {
      starred.push(entry);
    } else {
      regular.push(entry);
    }
  }
  return [...starred, ...regular];
}

/**
 * Formats a Date object as a local YYYY-MM-DD calendar key.
 */
export function toLocalDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Parses a YYYY-MM-DD string into a local Date at midnight, or null if invalid.
 */
export function parseLocalDateKey(dateKey: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const parsed = new Date(year, month - 1, day);
  if (
    parsed.getFullYear() !== year ||
    parsed.getMonth() !== month - 1 ||
    parsed.getDate() !== day
  ) {
    return null;
  }
  return parsed;
}

/**
 * Extracts a local YYYY-MM-DD calendar key from an ISO timestamp or date string.
 */
export function parseEntryLocalDateKey(timestamp: string): string | null {
  if (!timestamp) return null;
  // If already a pure YYYY-MM-DD date string, preserve local calendar day directly
  if (/^\d{4}-\d{2}-\d{2}$/.test(timestamp.trim())) {
    return parseLocalDateKey(timestamp) ? timestamp.trim() : null;
  }
  const parsed = new Date(timestamp);
  if (Number.isNaN(parsed.getTime())) return null;
  return toLocalDateKey(parsed);
}

/**
 * Resolves a quick time-frame preset into explicit inclusive local start/end YYYY-MM-DD bounds.
 */
export function resolveDatePresetRange(
  preset: Exclude<DatePresetId, "CUSTOM">,
  referenceDate: Date = new Date()
): DateRangeFilter {
  if (preset === "ALL") {
    return EMPTY_DATE_RANGE;
  }

  const today = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  );
  const todayKey = toLocalDateKey(today);

  if (preset === "TODAY") {
    return { preset: "TODAY", startDate: todayKey, endDate: todayKey };
  }

  if (preset === "LAST_7_DAYS") {
    const start = new Date(today);
    start.setDate(start.getDate() - 6);
    return { preset: "LAST_7_DAYS", startDate: toLocalDateKey(start), endDate: todayKey };
  }

  if (preset === "LAST_30_DAYS") {
    const start = new Date(today);
    start.setDate(start.getDate() - 29);
    return { preset: "LAST_30_DAYS", startDate: toLocalDateKey(start), endDate: todayKey };
  }

  if (preset === "THIS_MONTH") {
    const start = new Date(today.getFullYear(), today.getMonth(), 1);
    return { preset: "THIS_MONTH", startDate: toLocalDateKey(start), endDate: todayKey };
  }

  // LAST_MONTH
  const prevMonthStart = new Date(today.getFullYear(), today.getMonth() - 1, 1);
  const prevMonthEnd = new Date(today.getFullYear(), today.getMonth(), 0);
  return {
    preset: "LAST_MONTH",
    startDate: toLocalDateKey(prevMonthStart),
    endDate: toLocalDateKey(prevMonthEnd),
  };
}

export function normalizeDateBounds(
  startDate: string,
  endDate: string
): { start: string; end: string } {
  const start = startDate.trim();
  const end = endDate.trim();
  if (start && end && start > end) {
    return { start: end, end: start };
  }
  return { start, end };
}

export function isDateRangeActive(range?: DateRangeFilter): boolean {
  if (!range) return false;
  return range.startDate.trim().length > 0 || range.endDate.trim().length > 0;
}

export function entryMatchesDateRange(
  entryTimestamp: string,
  range?: DateRangeFilter
): boolean {
  if (!isDateRangeActive(range)) return true;
  const entryDateKey = parseEntryLocalDateKey(entryTimestamp);
  if (!entryDateKey) return false;

  const { start, end } = normalizeDateBounds(range!.startDate, range!.endDate);
  if (start && entryDateKey < start) return false;
  if (end && entryDateKey > end) return false;
  return true;
}

function formatShortDateKey(dateKey: string, includeYear: boolean): string {
  const parsed = parseLocalDateKey(dateKey);
  if (!parsed) return dateKey;
  return parsed.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    ...(includeYear ? { year: "numeric" } : {}),
  });
}

export function formatDateRangeLabel(range: DateRangeFilter): string {
  if (!isDateRangeActive(range)) return "All dates";
  switch (range.preset) {
    case "TODAY":
      return "Today";
    case "LAST_7_DAYS":
      return "Last 7 days";
    case "LAST_30_DAYS":
      return "Last 30 days";
    case "THIS_MONTH":
      return "This month";
    case "LAST_MONTH":
      return "Last month";
    default: {
      const { start, end } = normalizeDateBounds(range.startDate, range.endDate);
      if (start && end) {
        if (start === end) {
          return formatShortDateKey(start, true);
        }
        const sameYear = start.slice(0, 4) === end.slice(0, 4);
        return `${formatShortDateKey(start, !sameYear)} – ${formatShortDateKey(end, !sameYear)}`;
      }
      if (start) return `From ${formatShortDateKey(start, true)}`;
      if (end) return `Until ${formatShortDateKey(end, true)}`;
      return "All dates";
    }
  }
}

export function filterReflectionEntries(
  entries: JournalEntry[],
  corpusById: Map<string, string>,
  criteria: ReflectionFilterCriteria
): JournalEntry[] {
  const {
    searchQuery,
    selectedTags,
    selectedCategory,
    selectedSentiment,
    favoritesOnly,
    dateRange,
  } = criteria;

  const rawQuery = searchQuery.trim().toLowerCase();
  const queryTokens = rawQuery
    .split(/[\s,;]+/)
    .map((t) => t.trim())
    .filter(Boolean);

  const normalizedSelectedTags = new Set(
    selectedTags.map(normalizeTag).filter(Boolean)
  );

  const filtered = entries.filter((entry) => {
    if (favoritesOnly && !entry.favorite) {
      return false;
    }

    if (dateRange && !entryMatchesDateRange(entry.timestamp, dateRange)) {
      return false;
    }

    if (selectedCategory !== "ALL" && entry.category !== selectedCategory) {
      return false;
    }

    if (selectedSentiment !== "ALL" && (entry.sentiment || "neutral") !== selectedSentiment) {
      return false;
    }

    if (normalizedSelectedTags.size > 0) {
      const entryTags = (entry.moodTags || []).map(normalizeTag).filter(Boolean);
      const hasAnyExplicitTag = entryTags.some((t) => normalizedSelectedTags.has(t));
      if (!hasAnyExplicitTag) {
        // Also check if any selected mood tag is referenced in the entry's text corpus
        const corpus = corpusById.get(entry.id) ?? buildEntrySearchCorpus(entry);
        const matchesCorpusTag = Array.from(normalizedSelectedTags).some((t) => {
          const bare = t.replace(/^#+/, "");
          return corpus.includes(t) || (bare.length >= 3 && corpus.includes(bare));
        });
        if (!matchesCorpusTag) {
          return false;
        }
      }
    }

    if (queryTokens.length > 0) {
      const corpus = corpusById.get(entry.id) ?? buildEntrySearchCorpus(entry);
      
      // Fast path: if the corpus contains the full search query string as a substring
      if (corpus.includes(rawQuery)) {
        return true;
      }

      // Check each token against content, tags, and indexed fields
      const matchesAllTokens = queryTokens.every((rawToken) => {
        const token = rawToken.replace(/^["'#]+|["']+$/g, "");
        if (!token) return true;
        return (
          corpus.includes(rawToken) ||
          corpus.includes(token) ||
          corpus.includes(`#${token}`)
        );
      });
      if (!matchesAllTokens) {
        return false;
      }
    }

    return true;
  });

  return sortEntriesWithFavoritesFirst(filtered);
}

export interface EntryMatchSnippet {
  text: string;
  tokens: string[];
}

/**
 * Extracts a contextual text excerpt from the entry's content or structured fields
 * around the first matched search keyword so users can see where keywords matched.
 */
export function extractEntryMatchSnippet(
  entry: JournalEntry,
  searchQuery: string
): EntryMatchSnippet | null {
  const rawQuery = searchQuery.trim().toLowerCase();
  if (!rawQuery) return null;

  const tokens = rawQuery
    .split(/[\s,;]+/)
    .map((t) => t.trim().replace(/^["'#]+|["']+$/g, ""))
    .filter((t) => t.length >= 2);

  if (tokens.length === 0) return null;

  // Ordered candidate text blocks (prioritize primary written narrative content first)
  const candidates: Array<string | undefined | null> = [
    entry.content,
    entry.dreamDetails?.meaningReflection,
    entry.dreamDetails?.symbols,
    entry.dreamDetails?.title,
    entry.gratitudeDetails?.gratefulFor,
    entry.gratitudeDetails?.smallWin,
    entry.gratitudeDetails?.improvementGoal,
    entry.swotDetails?.objective,
    entry.swotDetails?.reflection,
    ...(entry.swotDetails?.strengths || []),
    ...(entry.swotDetails?.weaknesses || []),
    ...(entry.swotDetails?.opportunities || []),
    ...(entry.swotDetails?.threats || []),
    entry.callingDetails?.purpose,
    entry.callingDetails?.callingSignals,
    entry.callingDetails?.nextStep,
    entry.decisionDetails?.decisionTitle,
    entry.decisionDetails?.finalReflection,
    entry.habitDetails?.habitName,
    entry.habitDetails?.insight,
    entry.summary,
  ];

  for (const field of candidates) {
    if (!field || !field.trim()) continue;
    const normalized = field.replace(/\s+/g, " ").trim();
    const lower = normalized.toLowerCase();

    let firstMatchIdx = -1;
    for (const token of tokens) {
      const idx = lower.indexOf(token);
      if (idx !== -1 && (firstMatchIdx === -1 || idx < firstMatchIdx)) {
        firstMatchIdx = idx;
      }
    }

    if (firstMatchIdx !== -1) {
      const maxLen = 130;
      if (normalized.length <= maxLen) {
        return { text: normalized, tokens };
      }
      const start = Math.max(0, firstMatchIdx - 40);
      const end = Math.min(normalized.length, start + maxLen);
      const prefix = start > 0 ? "…" : "";
      const suffix = end < normalized.length ? "…" : "";
      return {
        text: `${prefix}${normalized.slice(start, end).trim()}${suffix}`,
        tokens,
      };
    }
  }

  return null;
}

