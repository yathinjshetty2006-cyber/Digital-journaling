import { JournalCategory, JournalEntry } from "./types";
import { normalizeTag } from "./entrySearch";

export type CsvExportScope = "complete" | "entries" | "categories" | "trends";
export type DateRangePreset = "7d" | "30d" | "all" | "custom";

export const ALL_JOURNAL_CATEGORIES: JournalCategory[] = [
  "Dream",
  "Gratitude",
  "SWOT",
  "Calling",
  "Decision",
  "Habit",
];

export const DATE_RANGE_PRESETS: { id: DateRangePreset; label: string }[] = [
  { id: "7d", label: "Last 7 Days" },
  { id: "30d", label: "Last 30 Days" },
  { id: "all", label: "All Time" },
  { id: "custom", label: "Custom Range" },
];

export interface CsvExportOptions {
  scope: CsvExportScope;
  selectedCategories: JournalCategory[];
  dateRangePreset?: DateRangePreset;
  startDate?: string; // YYYY-MM-DD inclusive (local time)
  endDate?: string;   // YYYY-MM-DD inclusive (local time)
  dateRangeLabel?: string;
}

export function toLocalInputDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function resolvePresetDateRange(
  preset: DateRangePreset,
  customStart?: string,
  customEnd?: string
): { startDate?: string; endDate?: string; label: string } {
  const today = new Date();
  const todayStr = toLocalInputDate(today);

  if (preset === "7d") {
    const start = new Date(today);
    start.setDate(today.getDate() - 6);
    return {
      startDate: toLocalInputDate(start),
      endDate: todayStr,
      label: "Last 7 Days",
    };
  }

  if (preset === "30d") {
    const start = new Date(today);
    start.setDate(today.getDate() - 29);
    return {
      startDate: toLocalInputDate(start),
      endDate: todayStr,
      label: "Last 30 Days",
    };
  }

  if (preset === "custom") {
    const label =
      customStart || customEnd
        ? `${customStart || "Start"} to ${customEnd || "Present"}`
        : "Custom Range";
    return {
      startDate: customStart || undefined,
      endDate: customEnd || undefined,
      label,
    };
  }

  return {
    startDate: undefined,
    endDate: undefined,
    label: "All Time",
  };
}

export function formatExportRangeSummary(
  options: Pick<CsvExportOptions, "dateRangePreset" | "startDate" | "endDate" | "dateRangeLabel">
): string {
  const preset =
    options.dateRangePreset ||
    (options.startDate || options.endDate ? "custom" : "all");
  return resolvePresetDateRange(preset, options.startDate, options.endDate).label;
}

function sentimentToScore(sentiment: JournalEntry["sentiment"] | undefined): number {
  if (sentiment === "positive") return 9;
  if (sentiment === "negative") return 2;
  return 5;
}

/**
 * Parses a YYYY-MM-DD input string into local start-of-day or end-of-day epoch ms.
 */
export function parseLocalDateBoundary(dateStr: string, boundary: "start" | "end"): number | null {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return null;
  const [y, m, d] = dateStr.split("-").map(Number);
  if (!y || !m || !d) return null;
  const date =
    boundary === "start"
      ? new Date(y, m - 1, d, 0, 0, 0, 0)
      : new Date(y, m - 1, d, 23, 59, 59, 999);
  const ms = date.getTime();
  return Number.isNaN(ms) ? null : ms;
}

/**
 * Filters entries by optional local date range [startDate, endDate].
 */
export function filterEntriesByDateRange(
  entries: JournalEntry[],
  startDate?: string,
  endDate?: string
): JournalEntry[] {
  const startMs = startDate ? parseLocalDateBoundary(startDate, "start") : null;
  const endMs = endDate ? parseLocalDateBoundary(endDate, "end") : null;

  if (startMs === null && endMs === null) return entries;

  return entries.filter((entry) => {
    const t = new Date(entry.timestamp).getTime();
    if (Number.isNaN(t)) return false;
    if (startMs !== null && t < startMs) return false;
    if (endMs !== null && t > endMs) return false;
    return true;
  });
}

export function filterEntriesForCsvExport(
  entries: JournalEntry[],
  options: Pick<CsvExportOptions, "selectedCategories" | "dateRangePreset" | "startDate" | "endDate">
): JournalEntry[] {
  const preset =
    options.dateRangePreset ||
    (options.startDate || options.endDate ? "custom" : "all");
  const resolved = resolvePresetDateRange(preset, options.startDate, options.endDate);
  const categorySet = new Set<JournalCategory>(options.selectedCategories);
  const dateFiltered = filterEntriesByDateRange(entries, resolved.startDate, resolved.endDate);
  return dateFiltered.filter((entry) => categorySet.has(entry.category));
}

/**
 * Escapes a single CSV value per RFC 4180.
 */
export function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) return "";
  const normalized = String(value).replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  if (
    normalized.includes(",") ||
    normalized.includes('"') ||
    normalized.includes("\n") ||
    normalized.startsWith(" ") ||
    normalized.endsWith(" ")
  ) {
    return `"${normalized.replace(/"/g, '""')}"`;
  }
  return normalized;
}

function encodeCsvRow(cells: Array<string | number | boolean | null | undefined>): string {
  return cells.map(escapeCsvCell).join(",");
}

function formatIsoDateParts(timestamp: string): {
  iso: string;
  dateStr: string;
  timeStr: string;
  displayDate: string;
} {
  const parsed = new Date(timestamp);
  if (Number.isNaN(parsed.getTime())) {
    return {
      iso: timestamp || "",
      dateStr: "",
      timeStr: "",
      displayDate: timestamp || "",
    };
  }
  const y = parsed.getFullYear();
  const m = String(parsed.getMonth() + 1).padStart(2, "0");
  const d = String(parsed.getDate()).padStart(2, "0");
  const hh = String(parsed.getHours()).padStart(2, "0");
  const mm = String(parsed.getMinutes()).padStart(2, "0");
  const displayDate = parsed.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  return {
    iso: parsed.toISOString(),
    dateStr: `${y}-${m}-${d}`,
    timeStr: `${hh}:${mm}`,
    displayDate,
  };
}

function resolveEntryTitle(entry: JournalEntry): string {
  if (entry.category === "Dream" && entry.dreamDetails?.title) {
    return entry.dreamDetails.title;
  }
  if (entry.category === "SWOT" && entry.swotDetails?.objective) {
    return entry.swotDetails.objective;
  }
  if (entry.category === "Decision" && entry.decisionDetails?.decisionTitle) {
    return entry.decisionDetails.decisionTitle;
  }
  if (entry.category === "Habit" && entry.habitDetails?.habitName) {
    return entry.habitDetails.habitName;
  }
  if (entry.category === "Calling" && entry.callingDetails?.purpose) {
    return entry.callingDetails.purpose;
  }
  if (entry.category === "Gratitude" && entry.gratitudeDetails?.gratefulFor) {
    return entry.gratitudeDetails.gratefulFor;
  }
  return `${entry.category} Reflection`;
}

/**
 * Builds tabular rows (header + data rows) for individual journal entries and
 * all categorized module details.
 */
export function buildEntriesCsvRows(entries: JournalEntry[]): string[] {
  const headers = [
    "Entry ID",
    "Timestamp (ISO)",
    "Date",
    "Time",
    "Category",
    "Title / Objective",
    "Sentiment",
    "Sentiment Score (1-10)",
    "Mood Tags",
    "AI Summary",
    "Narrative Content",
    // Dream categorized fields
    "Dream Category",
    "Lucidity Level",
    "Sleep Quality",
    "Dream Intensity (1-10)",
    "Time Woke Up",
    "Dream Emotions",
    "Dream Symbols",
    "Dream People / Animals",
    "Dream Places",
    "Reality Check Used",
    "Dream Meaning Reflection",
    // Gratitude categorized fields
    "Grateful For",
    "Small Win",
    "Improvement Goal",
    // SWOT categorized fields
    "SWOT Strengths",
    "SWOT Weaknesses",
    "SWOT Opportunities",
    "SWOT Threats",
    "SWOT Scores (S/W/O/T)",
    "SWOT Action Plan",
    "SWOT Reflection",
    // Calling categorized fields
    "Calling Purpose",
    "Calling Signals",
    "Calling Alignment (Life/Clarity/Emotion/Purpose/Discipline)",
    "Calling Next Step",
    // Decision categorized fields
    "Decision Options Evaluated",
    "Decision Final Reflection",
    // Habit categorized fields
    "Habit Name",
    "Habit Triggers Logged",
    "Habit Weekly Ratings Summary",
    "Habit Insight",
  ];

  const sorted = [...entries].sort(
    (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
  );

  const rows: string[] = [encodeCsvRow(headers)];

  for (const entry of sorted) {
    const { iso, dateStr, timeStr } = formatIsoDateParts(entry.timestamp);
    const sentiment = entry.sentiment || "neutral";
    const score = sentimentToScore(sentiment);
    const tags = (entry.moodTags || []).map(normalizeTag).filter(Boolean).join("; ");

    const dd = entry.dreamDetails;
    const dreamEmotions = dd
      ? [...(dd.keyEmotions || []), dd.otherEmotion].filter(Boolean).join("; ")
      : "";

    const gd = entry.gratitudeDetails;

    const sd = entry.swotDetails;
    const swotScores = sd
      ? `${sd.strengthLevel}/10 | ${sd.weaknessImpact}/10 | ${sd.opportunityPotential}/10 | ${sd.threatSeverity}/10`
      : "";
    const swotActions = sd?.actionPlan?.length
      ? sd.actionPlan
          .filter((a) => a.problem || a.action)
          .map((a) => `${a.action} (${a.status}${a.deadline ? `, due ${a.deadline}` : ""})`)
          .join("; ")
      : "";

    const cd = entry.callingDetails;
    const callingScores = cd
      ? `${cd.lifeAlignment}/10 | ${cd.mentalClarity}/10 | ${cd.emotionalStability}/10 | ${cd.purposeDirection}/10 | ${cd.disciplineConsistency}/10`
      : "";

    const dec = entry.decisionDetails;
    const decisionOptions = dec?.optionsComparison?.length
      ? dec.optionsComparison
          .filter((o) => o.option)
          .map((o) => `${o.option} (Benefits: ${o.benefits || "N/A"}; Risks: ${o.risks || "N/A"})`)
          .join(" | ")
      : "";

    const hd = entry.habitDetails;
    const habitTriggers = hd?.triggerAnalysis?.length
      ? hd.triggerAnalysis
          .filter((t) => t.trigger || t.actionTaken)
          .map((t) => `${t.trigger} -> ${t.actionTaken} (${t.result})`)
          .join("; ")
      : "";
    const habitWeekly = hd?.weeklyVisualization?.length
      ? hd.weeklyVisualization
          .map((w) => `${w.day.slice(0, 3)}: E=${w.energy}/F=${w.focus}/M=${w.mood}/D=${w.discipline}`)
          .join("; ")
      : "";

    rows.push(
      encodeCsvRow([
        entry.id,
        iso,
        dateStr,
        timeStr,
        entry.category,
        resolveEntryTitle(entry),
        sentiment,
        score,
        tags,
        entry.summary || "",
        entry.content || "",
        // Dream
        dd?.dreamCategory || "",
        dd?.lucidityLevel || "",
        dd?.sleepQuality || "",
        dd?.intensity ?? "",
        dd?.timeWokeUp || "",
        dreamEmotions,
        dd?.symbols || "",
        dd?.peopleOrAnimals || "",
        dd?.places || "",
        dd?.realityCheckUsed || "",
        dd?.meaningReflection || "",
        // Gratitude
        gd?.gratefulFor || "",
        gd?.smallWin || "",
        gd?.improvementGoal || "",
        // SWOT
        sd?.strengths?.filter(Boolean).join("; ") || "",
        sd?.weaknesses?.filter(Boolean).join("; ") || "",
        sd?.opportunities?.filter(Boolean).join("; ") || "",
        sd?.threats?.filter(Boolean).join("; ") || "",
        swotScores,
        swotActions,
        sd?.reflection || "",
        // Calling
        cd?.purpose || "",
        cd?.callingSignals || "",
        callingScores,
        cd?.nextStep || "",
        // Decision
        decisionOptions,
        dec?.finalReflection || "",
        // Habit
        hd?.habitName || "",
        habitTriggers,
        habitWeekly,
        hd?.insight || "",
      ])
    );
  }

  return rows;
}

/**
 * Builds aggregated category summary rows across the user's selected categories.
 */
export function buildCategorySummaryCsvRows(
  entries: JournalEntry[],
  categoriesToInclude: JournalCategory[] = ALL_JOURNAL_CATEGORIES
): string[] {
  const headers = [
    "Category",
    "Total Entries",
    "Share of Filtered Logs (%)",
    "Positive Entries",
    "Neutral Entries",
    "Negative Entries",
    "Avg Sentiment Score (1-10)",
    "Top Mood Tags",
    "Category Key Metric",
  ];

  const rows: string[] = [encodeCsvRow(headers)];
  const totalCount = entries.length;

  for (const category of categoriesToInclude) {
    const catEntries = entries.filter((e) => e.category === category);
    const count = catEntries.length;
    const sharePct = totalCount > 0 ? Math.round((count / totalCount) * 1000) / 10 : 0;

    let pos = 0;
    let neu = 0;
    let neg = 0;
    let scoreSum = 0;
    const tagFreq = new Map<string, number>();

    for (const entry of catEntries) {
      const s = entry.sentiment || "neutral";
      if (s === "positive") pos++;
      else if (s === "negative") neg++;
      else neu++;
      scoreSum += sentimentToScore(s);

      for (const raw of entry.moodTags || []) {
        const norm = normalizeTag(raw);
        if (norm) tagFreq.set(norm, (tagFreq.get(norm) || 0) + 1);
      }
    }

    const avgScore = count > 0 ? Math.round((scoreSum / count) * 100) / 100 : 0;
    const topTags = Array.from(tagFreq.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([tag, freq]) => `${tag} (${freq})`)
      .join("; ");

    let keyMetric = "No entries in selected range";
    if (count > 0) {
      if (category === "Dream") {
        const lucidCount = catEntries.filter(
          (e) =>
            e.dreamDetails?.dreamCategory === "lucid" ||
            e.dreamDetails?.lucidityLevel === "fully" ||
            e.dreamDetails?.lucidityLevel === "partially"
        ).length;
        const avgIntensity =
          Math.round(
            (catEntries.reduce((acc, e) => acc + (e.dreamDetails?.intensity || 5), 0) / count) * 10
          ) / 10;
        keyMetric = `${lucidCount} lucid dreams; Avg intensity ${avgIntensity}/10`;
      } else if (category === "Gratitude") {
        const winsCount = catEntries.filter((e) => Boolean(e.gratitudeDetails?.smallWin?.trim())).length;
        keyMetric = `${winsCount} daily wins recorded`;
      } else if (category === "SWOT") {
        const totalActions = catEntries.reduce(
          (acc, e) => acc + (e.swotDetails?.actionPlan?.length || 0),
          0
        );
        keyMetric = `${totalActions} strategic action items mapped`;
      } else if (category === "Calling") {
        const avgAlign =
          Math.round(
            (catEntries.reduce((acc, e) => acc + (e.callingDetails?.lifeAlignment || 5), 0) /
              count) *
              10
          ) / 10;
        keyMetric = `Avg life alignment ${avgAlign}/10`;
      } else if (category === "Decision") {
        const optionsTotal = catEntries.reduce(
          (acc, e) => acc + (e.decisionDetails?.optionsComparison?.length || 0),
          0
        );
        keyMetric = `${optionsTotal} decision options compared`;
      } else if (category === "Habit") {
        const triggerTotal = catEntries.reduce(
          (acc, e) => acc + (e.habitDetails?.triggerAnalysis?.length || 0),
          0
        );
        keyMetric = `${triggerTotal} habit triggers analyzed`;
      }
    }

    rows.push(
      encodeCsvRow([
        category,
        count,
        sharePct,
        pos,
        neu,
        neg,
        count > 0 ? avgScore : "",
        topTags,
        keyMetric,
      ])
    );
  }

  return rows;
}

/**
 * Builds chronological daily sentiment trend rows with rolling 3-period averages.
 */
export function buildSentimentTrendsCsvRows(
  entries: JournalEntry[],
  allowDemoFallbackWhenEmpty = false
): string[] {
  const headers = [
    "Date",
    "Display Date",
    "Entries Logged",
    "Categories Logged",
    "Positive Count",
    "Neutral Count",
    "Negative Count",
    "Dominant Sentiment",
    "Daily Avg Sentiment Score (1-10)",
    "Rolling 3-Day Sentiment Avg (1-10)",
    "Data Source",
  ];

  const rows: string[] = [encodeCsvRow(headers)];

  if (entries.length === 0) {
    if (!allowDemoFallbackWhenEmpty) {
      return rows;
    }

    const sampleTrend = [
      { date: "2026-05-18", label: "May 18", score: 6, sentiment: "neutral" as const },
      { date: "2026-05-19", label: "May 19", score: 8, sentiment: "positive" as const },
      { date: "2026-05-20", label: "May 20", score: 4, sentiment: "negative" as const },
      { date: "2026-05-21", label: "May 21", score: 5, sentiment: "neutral" as const },
      { date: "2026-05-22", label: "May 22", score: 9, sentiment: "positive" as const },
      { date: "2026-05-23", label: "May 23", score: 7, sentiment: "positive" as const },
      { date: "2026-05-24", label: "May 24", score: 8, sentiment: "positive" as const },
    ];

    sampleTrend.forEach((item, idx) => {
      const windowSlice = sampleTrend.slice(Math.max(0, idx - 2), idx + 1);
      const rolling =
        Math.round(
          (windowSlice.reduce((sum, w) => sum + w.score, 0) / windowSlice.length) * 100
        ) / 100;

      rows.push(
        encodeCsvRow([
          item.date,
          item.label,
          0,
          "",
          item.sentiment === "positive" ? 1 : 0,
          item.sentiment === "neutral" ? 1 : 0,
          item.sentiment === "negative" ? 1 : 0,
          item.sentiment,
          item.score,
          rolling,
          "Preview Sample (No entries logged yet)",
        ])
      );
    });

    return rows;
  }

  const byDate = new Map<
    string,
    {
      displayDate: string;
      entries: JournalEntry[];
    }
  >();

  const chronological = [...entries].sort(
    (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
  );

  for (const entry of chronological) {
    const { dateStr, displayDate } = formatIsoDateParts(entry.timestamp);
    const key = dateStr || entry.id;
    const existing = byDate.get(key);
    if (existing) {
      existing.entries.push(entry);
    } else {
      byDate.set(key, { displayDate, entries: [entry] });
    }
  }

  const dailyPoints = Array.from(byDate.entries()).map(([dateKey, group]) => {
    let pos = 0;
    let neu = 0;
    let neg = 0;
    let scoreTotal = 0;
    const categoriesSet = new Set<string>();

    for (const e of group.entries) {
      const s = e.sentiment || "neutral";
      if (s === "positive") pos++;
      else if (s === "negative") neg++;
      else neu++;
      scoreTotal += sentimentToScore(s);
      categoriesSet.add(e.category);
    }

    const avgScore = Math.round((scoreTotal / group.entries.length) * 100) / 100;
    let dominant: string = "neutral";
    if (pos > neg && pos >= neu) dominant = "positive";
    else if (neg > pos && neg >= neu) dominant = "negative";

    return {
      dateKey,
      displayDate: group.displayDate,
      count: group.entries.length,
      categories: Array.from(categoriesSet).join("; "),
      pos,
      neu,
      neg,
      dominant,
      avgScore,
    };
  });

  dailyPoints.forEach((point, idx) => {
    const windowSlice = dailyPoints.slice(Math.max(0, idx - 2), idx + 1);
    const rollingAvg =
      Math.round(
        (windowSlice.reduce((acc, item) => acc + item.avgScore, 0) / windowSlice.length) * 100
      ) / 100;

    rows.push(
      encodeCsvRow([
        point.dateKey,
        point.displayDate,
        point.count,
        point.categories,
        point.pos,
        point.neu,
        point.neg,
        point.dominant,
        point.avgScore,
        rollingAvg,
        "Live Journal Entries",
      ])
    );
  });

  return rows;
}

/**
 * Generates the final UTF-8 CSV content for the configured options and triggers
 * an iframe-safe browser file download.
 */
export function downloadDashboardCsv(
  allEntries: JournalEntry[],
  options: CsvExportOptions = {
    scope: "complete",
    selectedCategories: ALL_JOURNAL_CATEGORIES,
    dateRangePreset: "all",
  }
): { exportedCount: number; filename: string } {
  const { scope, selectedCategories, dateRangePreset, startDate, endDate, dateRangeLabel } = options;

  const activePreset =
    dateRangePreset || (startDate || endDate ? "custom" : "all");
  const resolvedRange = resolvePresetDateRange(activePreset, startDate, endDate);

  const filteredEntries = filterEntriesForCsvExport(allEntries, {
    selectedCategories,
    dateRangePreset: activePreset,
    startDate: resolvedRange.startDate,
    endDate: resolvedRange.endDate,
  });

  const isUnfilteredEmptyNotebook =
    allEntries.length === 0 &&
    activePreset === "all" &&
    selectedCategories.length === ALL_JOURNAL_CATEGORIES.length;

  const rangeDescription =
    activePreset === "custom"
      ? resolvedRange.label
      : resolvedRange.startDate && resolvedRange.endDate
        ? `${resolvedRange.label} (${resolvedRange.startDate} to ${resolvedRange.endDate})`
        : dateRangeLabel || resolvedRange.label;

  const sections: string[] = [];

  if (scope === "entries") {
    sections.push(...buildEntriesCsvRows(filteredEntries));
  } else if (scope === "categories") {
    sections.push(...buildCategorySummaryCsvRows(filteredEntries, selectedCategories));
  } else if (scope === "trends") {
    sections.push(
      ...buildSentimentTrendsCsvRows(filteredEntries, isUnfilteredEmptyNotebook)
    );
  } else {
    sections.push(encodeCsvRow(["EXPORT REPORT METADATA"]));
    sections.push(
      encodeCsvRow(["Exported At", "Date Range", "Selected Categories", "Matching Entries"])
    );
    sections.push(
      encodeCsvRow([
        new Date().toISOString(),
        rangeDescription,
        selectedCategories.join("; "),
        filteredEntries.length,
      ])
    );
    sections.push("");
    sections.push(encodeCsvRow(["SECTION 1: JOURNAL ENTRIES & CATEGORIZED MODULE DATA"]));
    sections.push(...buildEntriesCsvRows(filteredEntries));
    sections.push("");
    sections.push(encodeCsvRow(["SECTION 2: CATEGORIZED DATA BREAKDOWN"]));
    sections.push(...buildCategorySummaryCsvRows(filteredEntries, selectedCategories));
    sections.push("");
    sections.push(encodeCsvRow(["SECTION 3: SENTIMENT TRENDS OVER TIME"]));
    sections.push(
      ...buildSentimentTrendsCsvRows(filteredEntries, isUnfilteredEmptyNotebook)
    );
  }

  const csvContent = "\uFEFF" + sections.join("\r\n") + "\r\n";
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);

  const now = new Date();
  const todayStamp = toLocalInputDate(now);

  const scopeSlug = scope === "complete" ? "full-analytics" : scope;
  const dateSlug =
    activePreset === "7d"
      ? `last-7-days-${todayStamp}`
      : activePreset === "30d"
        ? `last-30-days-${todayStamp}`
        : resolvedRange.startDate && resolvedRange.endDate
          ? `${resolvedRange.startDate}_to_${resolvedRange.endDate}`
          : resolvedRange.startDate
            ? `from_${resolvedRange.startDate}`
            : resolvedRange.endDate
              ? `until_${resolvedRange.endDate}`
              : `all-time-${todayStamp}`;

  const filename = `digital-journal-${scopeSlug}-${dateSlug}.csv`;

  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.setAttribute("download", filename);
  anchor.style.display = "none";
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);

  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);

  return { exportedCount: filteredEntries.length, filename };
}

/**
 * Exports journal entries as a formatted JSON file to the user's browser download folder for local archival.
 */
export function downloadJournalJson(
  allEntries: JournalEntry[],
  options?: Partial<CsvExportOptions>
): { exportedCount: number; filename: string } {
  const selectedCategories = options?.selectedCategories || ALL_JOURNAL_CATEGORIES;
  const filteredEntries = options
    ? filterEntriesForCsvExport(allEntries, {
        selectedCategories,
        dateRangePreset:
          options.dateRangePreset || (options.startDate || options.endDate ? "custom" : "all"),
        startDate: options.startDate,
        endDate: options.endDate,
      })
    : allEntries;

  const now = new Date();
  const todayStamp = toLocalInputDate(now);
  const filename = `journal-entries-archive-${todayStamp}.json`;

  const archivePayload = {
    archiveMetadata: {
      exportedAt: now.toISOString(),
      exportType: "LocalArchival",
      app: "Synergistic Journaling System",
      version: "1.0.0",
      totalEntries: filteredEntries.length,
      categoriesIncluded: selectedCategories,
      dateRange: options?.dateRangeLabel || "All Time",
    },
    entries: filteredEntries,
  };

  const jsonString = JSON.stringify(archivePayload, null, 2);
  const blob = new Blob([jsonString], { type: "application/json;charset=utf-8;" });
  const url = URL.createObjectURL(blob);

  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.setAttribute("download", filename);
  anchor.style.display = "none";
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);

  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);

  return { exportedCount: filteredEntries.length, filename };
}

/**
 * Builds a formatted JSON payload and filename for exporting an individual journal entry.
 */
export function buildSingleEntryJsonExport(
  entry: JournalEntry,
  exportedAt: Date = new Date()
): { filename: string; json: string } {
  const { dateStr } = formatIsoDateParts(entry.timestamp);
  const dateSlug = dateStr || toLocalInputDate(exportedAt);
  const categorySlug = String(entry.category || "entry")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "entry";
  const shortId = String(entry.id || "item")
    .replace(/[^a-zA-Z0-9_-]/g, "")
    .slice(0, 8) || "item";
  const filename = `journal-entry-${categorySlug}-${dateSlug}-${shortId}.json`;

  const payload = {
    exportMetadata: {
      exportedAt: exportedAt.toISOString(),
      exportType: "SingleEntry",
      app: "Synergistic Journaling System",
      version: "1.0.0",
      entryId: entry.id,
      category: entry.category,
    },
    entry,
  };

  return {
    filename,
    json: JSON.stringify(payload, null, 2),
  };
}

/**
 * Exports a single journal entry as a formatted JSON file to the user's browser download folder.
 */
export function downloadSingleEntryJson(entry: JournalEntry): { filename: string } {
  const { filename, json } = buildSingleEntryJsonExport(entry);
  const blob = new Blob([json], { type: "application/json;charset=utf-8;" });
  const url = URL.createObjectURL(blob);

  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.setAttribute("download", filename);
  anchor.style.display = "none";
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);

  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);

  return { filename };
}

/**
 * Convenience helper to export ALL journal entries as a complete CSV archive to the browser download folder.
 */
export function downloadAllJournalCsv(
  allEntries: JournalEntry[]
): { exportedCount: number; filename: string } {
  return downloadDashboardCsv(allEntries, {
    scope: "complete",
    selectedCategories: ALL_JOURNAL_CATEGORIES,
    dateRangePreset: "all",
  });
}
