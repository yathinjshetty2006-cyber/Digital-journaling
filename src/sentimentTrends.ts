import { JournalEntry } from "./types";

export type SentimentTrendTimeframe = "30d" | "7d" | "all";

export interface DailySentimentTrendPoint {
  dateKey: string;
  label: string;
  fullDate: string;
  score: number | null;
  polarity: number | null;
  rollingScore: number | null;
  rollingPolarity: number | null;
  positive: number;
  neutral: number;
  negative: number;
  total: number;
  hasLog: boolean;
  tags: string[];
}

export interface SentimentTrendSummary {
  avgScore: number | null;
  netPolarity: number;
  activeDays: number;
  totalDays: number;
  dominantMood: string;
  peakScore: number | null;
  peakPolarity: number | null;
  lowestScore: number | null;
  lowestPolarity: number | null;
  positiveCount: number;
  neutralCount: number;
  negativeCount: number;
  trendDelta: number | null;
  isDemo: boolean;
}

export interface DailySentimentTrendsDataset {
  points: DailySentimentTrendPoint[];
  summary: SentimentTrendSummary;
}

function toLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function computeEntrySentimentScore(entry: Pick<JournalEntry, "sentiment">): number {
  if (entry.sentiment === "positive") return 9;
  if (entry.sentiment === "negative") return 2;
  return 5;
}

export function computeEntrySentimentPolarity(entry: Pick<JournalEntry, "sentiment">): number {
  if (entry.sentiment === "positive") return 1;
  if (entry.sentiment === "negative") return -1;
  return 0;
}

function computeProgressDelta(loggedScores: number[]): number | null {
  if (loggedScores.length < 2) return null;
  const midpoint = Math.floor(loggedScores.length / 2);
  const firstHalf = loggedScores.slice(0, midpoint);
  const secondHalf = loggedScores.slice(midpoint);
  if (firstHalf.length === 0 || secondHalf.length === 0) return null;
  const firstAvg = firstHalf.reduce((s, v) => s + v, 0) / firstHalf.length;
  const secondAvg = secondHalf.reduce((s, v) => s + v, 0) / secondHalf.length;
  return Number((secondAvg - firstAvg).toFixed(1));
}

function buildDemoDataset(
  timeframe: SentimentTrendTimeframe,
  now: Date
): DailySentimentTrendsDataset {
  const baseScores = [
    6.5, 6.8, 7.2, 7.0, 8.2, 8.5, 8.0, 7.5, 6.9, 6.2,
    5.8, 5.0, 5.9, 7.1, 7.8, 8.4, 8.2, 7.6, 7.0, 6.4,
    6.0, 6.8, 7.5, 8.3, 8.9, 8.6, 8.1, 7.8, 8.2, 8.5,
  ];

  const demoPoints: DailySentimentTrendPoint[] = [];
  for (let i = 29; i >= 0; i--) {
    const d = new Date(now);
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() - i);
    const dateKey = toLocalDateKey(d);
    const label = d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
    const fullDate = d.toLocaleDateString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric",
    });
    const score = baseScores[29 - i] ?? 7.0;
    const polarity = Number(((score - 5) / 4.5).toFixed(2));
    const pos = score >= 6.5 ? Math.round(score / 2.5) : 0;
    const neu = 1;
    const neg = score < 5.5 ? 1 : 0;

    demoPoints.push({
      dateKey,
      label,
      fullDate,
      score,
      polarity,
      rollingScore: score,
      rollingPolarity: polarity,
      positive: pos,
      neutral: neu,
      negative: neg,
      total: pos + neu + neg,
      hasLog: true,
      tags: ["reflective", score >= 7 ? "happy" : "tired"],
    });
  }

  const enrichedDemo = demoPoints.map((pt, idx) => {
    const slice = demoPoints.slice(Math.max(0, idx - 2), idx + 1);
    const rollingScore = Number(
      (slice.reduce((s, p) => s + (p.score ?? 0), 0) / slice.length).toFixed(1)
    );
    const rollingPolarity = Number(
      (slice.reduce((s, p) => s + (p.polarity ?? 0), 0) / slice.length).toFixed(2)
    );
    return { ...pt, rollingScore, rollingPolarity };
  });

  const slicedDemo =
    timeframe === "7d" ? enrichedDemo.slice(-7) : enrichedDemo;

  const scores = slicedDemo.map((p) => p.score ?? 0);
  const polarities = slicedDemo.map((p) => p.polarity ?? 0);
  const avgScore = Number(
    (scores.reduce((s, v) => s + v, 0) / scores.length).toFixed(1)
  );
  const positiveCount = slicedDemo.reduce((s, p) => s + p.positive, 0);
  const neutralCount = slicedDemo.reduce((s, p) => s + p.neutral, 0);
  const negativeCount = slicedDemo.reduce((s, p) => s + p.negative, 0);
  const grandTotal = positiveCount + neutralCount + negativeCount;
  const netPolarity =
    grandTotal > 0
      ? Number(((positiveCount - negativeCount) / grandTotal).toFixed(2))
      : 0;

  return {
    points: slicedDemo,
    summary: {
      avgScore,
      netPolarity,
      activeDays: slicedDemo.length,
      totalDays: slicedDemo.length,
      dominantMood: "Optimistic & Reflective",
      peakScore: Math.max(...scores),
      peakPolarity: Math.max(...polarities),
      lowestScore: Math.min(...scores),
      lowestPolarity: Math.min(...polarities),
      positiveCount,
      neutralCount,
      negativeCount,
      trendDelta: computeProgressDelta(scores),
      isDemo: true,
    },
  };
}

export function buildDailySentimentTrends(
  entries: JournalEntry[],
  timeframe: SentimentTrendTimeframe = "30d",
  now: Date = new Date()
): DailySentimentTrendsDataset {
  if (!entries || entries.length === 0) {
    return buildDemoDataset(timeframe, now);
  }

  const anchor = new Date(now);
  anchor.setHours(12, 0, 0, 0);

  const byDate = new Map<string, JournalEntry[]>();
  for (const entry of entries) {
    if (!entry.timestamp) continue;
    const d = new Date(entry.timestamp);
    if (Number.isNaN(d.getTime())) continue;
    const key = toLocalDateKey(d);
    const group = byDate.get(key) || [];
    group.push(entry);
    byDate.set(key, group);
  }

  let dateList: string[] = [];
  if (timeframe === "30d") {
    for (let i = 29; i >= 0; i--) {
      const d = new Date(anchor);
      d.setDate(anchor.getDate() - i);
      dateList.push(toLocalDateKey(d));
    }
  } else if (timeframe === "7d") {
    for (let i = 6; i >= 0; i--) {
      const d = new Date(anchor);
      d.setDate(anchor.getDate() - i);
      dateList.push(toLocalDateKey(d));
    }
  } else {
    const recordedDates = Array.from(byDate.keys()).sort();
    dateList = recordedDates.length > 0 ? recordedDates : [toLocalDateKey(anchor)];
  }

  let totalPositive = 0;
  let totalNeutral = 0;
  let totalNegative = 0;
  let loggedDayCount = 0;
  let scoreSum = 0;
  let peakScore: number | null = null;
  let lowestScore: number | null = null;
  let peakPolarity: number | null = null;
  let lowestPolarity: number | null = null;
  const loggedDailyScores: number[] = [];
  const moodTagCounts = new Map<string, number>();

  const rawPoints = dateList.map((dateKey) => {
    const group = byDate.get(dateKey) || [];
    const hasLog = group.length > 0;
    let pos = 0;
    let neu = 0;
    let neg = 0;
    let dayScoreSum = 0;
    let dayPolaritySum = 0;
    const dayTags: string[] = [];

    for (const entry of group) {
      const sentiment = entry.sentiment || "neutral";
      if (sentiment === "positive") pos++;
      else if (sentiment === "negative") neg++;
      else neu++;

      dayScoreSum += computeEntrySentimentScore(entry);
      dayPolaritySum += computeEntrySentimentPolarity(entry);

      for (const tag of entry.moodTags || []) {
        const clean = tag.trim().toLowerCase().replace(/^#+/, "");
        if (clean) {
          dayTags.push(clean);
          moodTagCounts.set(clean, (moodTagCounts.get(clean) || 0) + 1);
        }
      }
    }

    totalPositive += pos;
    totalNeutral += neu;
    totalNegative += neg;

    let score: number | null = null;
    let polarity: number | null = null;

    if (hasLog) {
      loggedDayCount++;
      score = Number((dayScoreSum / group.length).toFixed(1));
      polarity = Number((dayPolaritySum / group.length).toFixed(2));
      scoreSum += score;
      loggedDailyScores.push(score);

      if (peakScore === null || score > peakScore) peakScore = score;
      if (lowestScore === null || score < lowestScore) lowestScore = score;
      if (peakPolarity === null || polarity > peakPolarity) peakPolarity = polarity;
      if (lowestPolarity === null || polarity < lowestPolarity) lowestPolarity = polarity;
    }

    const [y, m, d] = dateKey.split("-").map(Number);
    const dateObj = new Date(y, m - 1, d);
    const label = dateObj.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    });
    const fullDate = dateObj.toLocaleDateString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric",
    });

    return {
      dateKey,
      label,
      fullDate,
      polarity,
      score,
      hasLog,
      positive: pos,
      neutral: neu,
      negative: neg,
      total: group.length,
      tags: Array.from(new Set(dayTags)),
    };
  });

  const finalPoints: DailySentimentTrendPoint[] = rawPoints.map((pt, idx) => {
    const windowSlice = rawPoints
      .slice(Math.max(0, idx - 2), idx + 1)
      .filter((p) => p.hasLog && p.score !== null && p.polarity !== null);

    if (windowSlice.length === 0) {
      return {
        ...pt,
        rollingPolarity: null,
        rollingScore: null,
      };
    }

    const rollingPolarity = Number(
      (
        windowSlice.reduce((sum, w) => sum + (w.polarity ?? 0), 0) /
        windowSlice.length
      ).toFixed(2)
    );
    const rollingScore = Number(
      (
        windowSlice.reduce((sum, w) => sum + (w.score ?? 0), 0) /
        windowSlice.length
      ).toFixed(1)
    );

    return {
      ...pt,
      rollingPolarity,
      rollingScore,
    };
  });

  const avgScore =
    loggedDayCount > 0 ? Number((scoreSum / loggedDayCount).toFixed(1)) : null;
  const grandTotal = totalPositive + totalNeutral + totalNegative;
  const netPolarity =
    grandTotal > 0
      ? Number(((totalPositive - totalNegative) / grandTotal).toFixed(2))
      : 0;

  let dominantMood = "Balanced";
  if (moodTagCounts.size > 0) {
    const sortedTags = Array.from(moodTagCounts.entries()).sort(
      (a, b) => b[1] - a[1]
    );
    dominantMood = sortedTags[0][0];
  } else if (netPolarity > 0.2) {
    dominantMood = "Positive & Uplifted";
  } else if (netPolarity < -0.2) {
    dominantMood = "Reflective & Resetting";
  }

  return {
    points: finalPoints,
    summary: {
      avgScore,
      netPolarity,
      activeDays: loggedDayCount,
      totalDays: finalPoints.length,
      dominantMood,
      peakScore,
      peakPolarity,
      lowestScore,
      lowestPolarity,
      positiveCount: totalPositive,
      neutralCount: totalNeutral,
      negativeCount: totalNegative,
      trendDelta: computeProgressDelta(loggedDailyScores),
      isDemo: false,
    },
  };
}
