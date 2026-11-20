import { JournalCategory, JournalEntry } from "./types";

export const JOURNAL_CATEGORIES: JournalCategory[] = [
  "Dream",
  "Gratitude",
  "SWOT",
  "Calling",
  "Decision",
  "Habit",
];

export interface SevenDayIntensityPoint {
  dateKey: string;
  dayShort: string;
  dateLabel: string;
  fullDate: string;
  intensity: number;
  rollingIntensity: number;
  positive: number;
  neutral: number;
  negative: number;
  entryCount: number;
  hasLog: boolean;
  topCategory: JournalCategory | null;
  topTag: string | null;
}

export interface CategoryMoodDistributionRow {
  category: JournalCategory;
  positive: number;
  neutral: number;
  negative: number;
  total: number;
  avgIntensity: number;
  topTags: string[];
}

export interface D3MoodDashboardDataset {
  sevenDayTrend: SevenDayIntensityPoint[];
  categoryDistribution7d: CategoryMoodDistributionRow[];
  categoryDistributionAll: CategoryMoodDistributionRow[];
  avgSevenDayIntensity: number;
  peakDayLabel: string;
  dominantCategory: JournalCategory;
  isDemo: boolean;
}

function toLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Computes a 1..10 mood intensity score for a single journal entry using its
 * AI-analyzed sentiment and optional module-specific emotional intensity signals.
 */
export function computeEntryMoodIntensity(entry: JournalEntry): number {
  const sentiment = entry.sentiment || "neutral";
  let base = sentiment === "positive" ? 8.2 : sentiment === "negative" ? 2.8 : 5.4;

  if (entry.category === "Dream" && typeof entry.dreamDetails?.intensity === "number") {
    const raw = Math.max(1, Math.min(10, entry.dreamDetails.intensity));
    base = sentiment === "negative" ? Math.max(1, 11 - raw * 0.65) : base * 0.55 + raw * 0.45;
  } else if (entry.category === "Calling" && typeof entry.callingDetails?.emotionalStability === "number") {
    const stability = Math.max(1, Math.min(10, entry.callingDetails.emotionalStability));
    base = base * 0.5 + stability * 0.5;
  } else if (entry.category === "SWOT" && entry.swotDetails) {
    const opp = Number(entry.swotDetails.opportunityPotential || 5);
    const threat = Number(entry.swotDetails.threatSeverity || 5);
    const ratio = Math.max(1, Math.min(10, 5 + (opp - threat) * 0.5));
    base = base * 0.6 + ratio * 0.4;
  } else if (entry.category === "Habit" && entry.habitDetails?.weeklyVisualization?.length) {
    const map: Record<string, number> = { low: 3.2, medium: 6.0, high: 9.0 };
    const vals = entry.habitDetails.weeklyVisualization.map(
      (r) => map[r.mood || "medium"] ?? 6.0
    );
    const avg = vals.reduce((s, v) => s + v, 0) / vals.length;
    base = base * 0.5 + avg * 0.5;
  }

  return Number(Math.max(1, Math.min(10, base)).toFixed(1));
}

function aggregateCategories(entries: JournalEntry[]): CategoryMoodDistributionRow[] {
  const buckets = new Map<
    JournalCategory,
    {
      positive: number;
      neutral: number;
      negative: number;
      intensitySum: number;
      tags: Map<string, number>;
    }
  >();

  for (const cat of JOURNAL_CATEGORIES) {
    buckets.set(cat, {
      positive: 0,
      neutral: 0,
      negative: 0,
      intensitySum: 0,
      tags: new Map<string, number>(),
    });
  }

  for (const entry of entries) {
    const cat = JOURNAL_CATEGORIES.includes(entry.category) ? entry.category : "Dream";
    const bucket = buckets.get(cat)!;
    const sentiment = entry.sentiment || "neutral";
    if (sentiment === "positive") bucket.positive += 1;
    else if (sentiment === "negative") bucket.negative += 1;
    else bucket.neutral += 1;

    bucket.intensitySum += computeEntryMoodIntensity(entry);
    for (const rawTag of entry.moodTags || []) {
      const normalized = rawTag.trim().toLowerCase();
      if (!normalized) continue;
      const key = normalized.startsWith("#") ? normalized : `#${normalized}`;
      bucket.tags.set(key, (bucket.tags.get(key) || 0) + 1);
    }
  }

  return JOURNAL_CATEGORIES.map((category) => {
    const b = buckets.get(category)!;
    const total = b.positive + b.neutral + b.negative;
    const topTags = Array.from(b.tags.entries())
      .sort((a, c) => c[1] - a[1])
      .slice(0, 3)
      .map(([tag]) => tag);

    return {
      category,
      positive: b.positive,
      neutral: b.neutral,
      negative: b.negative,
      total,
      avgIntensity: total > 0 ? Number((b.intensitySum / total).toFixed(1)) : 0,
      topTags,
    };
  });
}

function buildDemoDataset(today: Date): D3MoodDashboardDataset {
  const demoIntensities = [6.2, 7.1, 5.4, 7.8, 8.4, 7.6, 8.7];
  const demoCategories: JournalCategory[] = [
    "Habit",
    "Gratitude",
    "SWOT",
    "Dream",
    "Calling",
    "Decision",
    "Gratitude",
  ];
  const demoTags = [
    "#focused",
    "#grateful",
    "#analytical",
    "#lucid",
    "#inspired",
    "#calm",
    "#happy",
  ];

  const trend: SevenDayIntensityPoint[] = [];
  for (let i = 6; i >= 0; i--) {
    const idx = 6 - i;
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const intensity = demoIntensities[idx];
    const positive = intensity >= 7 ? 2 : 1;
    const neutral = 1;
    const negative = intensity < 6 ? 1 : 0;

    trend.push({
      dateKey: toLocalDateKey(d),
      dayShort: d.toLocaleDateString("en-US", { weekday: "short" }),
      dateLabel: d.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
      fullDate: d.toLocaleDateString("en-US", {
        weekday: "short",
        month: "short",
        day: "numeric",
      }),
      intensity,
      rollingIntensity: intensity,
      positive,
      neutral,
      negative,
      entryCount: positive + neutral + negative,
      hasLog: true,
      topCategory: demoCategories[idx],
      topTag: demoTags[idx],
    });
  }

  const enrichedTrend = trend.map((pt, idx) => {
    const slice = trend.slice(Math.max(0, idx - 2), idx + 1);
    const rolling = Number(
      (slice.reduce((sum, p) => sum + p.intensity, 0) / slice.length).toFixed(1)
    );
    return { ...pt, rollingIntensity: rolling };
  });

  const demoDistribution: CategoryMoodDistributionRow[] = [
    { category: "Gratitude", positive: 5, neutral: 1, negative: 0, total: 6, avgIntensity: 8.6, topTags: ["#grateful", "#calm"] },
    { category: "Dream", positive: 3, neutral: 2, negative: 1, total: 6, avgIntensity: 6.9, topTags: ["#lucid", "#curious"] },
    { category: "Habit", positive: 3, neutral: 1, negative: 1, total: 5, avgIntensity: 7.2, topTags: ["#focused", "#tired"] },
    { category: "Calling", positive: 3, neutral: 1, negative: 0, total: 4, avgIntensity: 8.1, topTags: ["#purpose", "#reflective"] },
    { category: "Decision", positive: 2, neutral: 2, negative: 0, total: 4, avgIntensity: 6.8, topTags: ["#clarity", "#steady"] },
    { category: "SWOT", positive: 1, neutral: 2, negative: 1, total: 4, avgIntensity: 5.9, topTags: ["#strategic", "#analytical"] },
  ];

  const avgSevenDayIntensity = Number(
    (enrichedTrend.reduce((s, p) => s + p.intensity, 0) / enrichedTrend.length).toFixed(1)
  );

  return {
    sevenDayTrend: enrichedTrend,
    categoryDistribution7d: demoDistribution,
    categoryDistributionAll: demoDistribution,
    avgSevenDayIntensity,
    peakDayLabel: enrichedTrend[enrichedTrend.length - 1].dateLabel,
    dominantCategory: "Gratitude",
    isDemo: true,
  };
}

export function buildD3MoodDashboardDataset(
  entries: JournalEntry[],
  now: Date = new Date()
): D3MoodDashboardDataset {
  if (!entries || entries.length === 0) {
    return buildDemoDataset(now);
  }

  const dayKeys: string[] = [];
  const dayKeySet = new Set<string>();
  const dateObjByKey = new Map<string, Date>();

  for (let i = 6; i >= 0; i--) {
    const d = new Date(now);
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() - i);
    const key = toLocalDateKey(d);
    dayKeys.push(key);
    dayKeySet.add(key);
    dateObjByKey.set(key, d);
  }

  const entriesByDate = new Map<string, JournalEntry[]>();
  const lastSevenDayEntries: JournalEntry[] = [];

  for (const entry of entries) {
    if (!entry.timestamp) continue;
    const d = new Date(entry.timestamp);
    if (Number.isNaN(d.getTime())) continue;
    const key = toLocalDateKey(d);
    if (dayKeySet.has(key)) {
      lastSevenDayEntries.push(entry);
      const list = entriesByDate.get(key) || [];
      list.push(entry);
      entriesByDate.set(key, list);
    }
  }

  const rawTrend: SevenDayIntensityPoint[] = dayKeys.map((dateKey) => {
    const group = entriesByDate.get(dateKey) || [];
    const dateObj = dateObjByKey.get(dateKey)!;
    const hasLog = group.length > 0;

    let pos = 0;
    let neu = 0;
    let neg = 0;
    let intensitySum = 0;
    const catCounts = new Map<JournalCategory, number>();
    const tagCounts = new Map<string, number>();

    for (const e of group) {
      const s = e.sentiment || "neutral";
      if (s === "positive") pos++;
      else if (s === "negative") neg++;
      else neu++;

      intensitySum += computeEntryMoodIntensity(e);
      catCounts.set(e.category, (catCounts.get(e.category) || 0) + 1);
      for (const raw of e.moodTags || []) {
        const clean = raw.trim().toLowerCase();
        if (!clean) continue;
        const normalized = clean.startsWith("#") ? clean : `#${clean}`;
        tagCounts.set(normalized, (tagCounts.get(normalized) || 0) + 1);
      }
    }

    const topCategory =
      Array.from(catCounts.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
    const topTag =
      Array.from(tagCounts.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;

    return {
      dateKey,
      dayShort: dateObj.toLocaleDateString("en-US", { weekday: "short" }),
      dateLabel: dateObj.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
      fullDate: dateObj.toLocaleDateString("en-US", {
        weekday: "short",
        month: "short",
        day: "numeric",
      }),
      intensity: hasLog ? Number((intensitySum / group.length).toFixed(1)) : 5.0,
      rollingIntensity: 5.0,
      positive: pos,
      neutral: neu,
      negative: neg,
      entryCount: group.length,
      hasLog,
      topCategory,
      topTag,
    };
  });

  const sevenDayTrend = rawTrend.map((pt, idx) => {
    const loggedSlice = rawTrend
      .slice(Math.max(0, idx - 2), idx + 1)
      .filter((p) => p.hasLog);
    const activeSlice = loggedSlice.length > 0 ? loggedSlice : [pt];
    const rolling = Number(
      (
        activeSlice.reduce((sum, item) => sum + item.intensity, 0) /
        activeSlice.length
      ).toFixed(1)
    );
    return { ...pt, rollingIntensity: rolling };
  });

  const loggedDays = sevenDayTrend.filter((d) => d.hasLog);
  const avgSevenDayIntensity =
    loggedDays.length > 0
      ? Number(
          (
            loggedDays.reduce((sum, d) => sum + d.intensity, 0) /
            loggedDays.length
          ).toFixed(1)
        )
      : 5.0;

  const peakDay =
    loggedDays.length > 0
      ? loggedDays.slice().sort((a, b) => b.intensity - a.intensity)[0]
      : sevenDayTrend[sevenDayTrend.length - 1];

  const categoryDistribution7d = aggregateCategories(lastSevenDayEntries);
  const categoryDistributionAll = aggregateCategories(entries);

  const activeCategorySource =
    lastSevenDayEntries.length > 0 ? categoryDistribution7d : categoryDistributionAll;
  const dominantCategory =
    activeCategorySource.slice().sort((a, b) => b.total - a.total)[0]?.category ||
    "Dream";

  return {
    sevenDayTrend,
    categoryDistribution7d,
    categoryDistributionAll,
    avgSevenDayIntensity,
    peakDayLabel: peakDay ? `${peakDay.dayShort} (${peakDay.intensity}/10)` : "N/A",
    dominantCategory,
    isDemo: false,
  };
}
