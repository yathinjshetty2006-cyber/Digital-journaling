import { jsPDF } from "jspdf";
import { JournalEntry, ReadingSpeed } from "./types";
import { getEntryDisplayTitle, normalizeTag } from "./entrySearch";
import {
  estimateEntryReadingTime,
  getReadingSpeedWpm,
  hasGeneratedSummary,
  normalizeReadingSpeed,
} from "./utils";

export type PdfThemePreset = "editorial" | "minimal" | "botanical" | "monochrome";
export type PdfFontFamily = "serif" | "sans" | "mono";
export type PdfFontSizePreset = "compact" | "standard" | "large";
export type PdfAccentColorOption =
  | "sentiment"
  | "emerald"
  | "indigo"
  | "amber"
  | "slate";
export type PdfPageFormat = "letter" | "a4";
export type PdfMarginPreset = "narrow" | "standard" | "wide";

export interface PdfStyleOptions {
  theme: PdfThemePreset;
  fontFamily: PdfFontFamily;
  fontSize: PdfFontSizePreset;
  accentColor: PdfAccentColorOption;
  pageFormat: PdfPageFormat;
  marginSize: PdfMarginPreset;
  includeSummary: boolean;
  includeTags: boolean;
  includeStructuredDetails: boolean;
  includeMetadata: boolean;
  pageBreakPerEntry: boolean;
  documentTitle: string;
}

export const PDF_STYLE_STORAGE_KEY = "pdf_export_style_options";

export const DEFAULT_PDF_STYLE_OPTIONS: PdfStyleOptions = {
  theme: "editorial",
  fontFamily: "serif",
  fontSize: "standard",
  accentColor: "sentiment",
  pageFormat: "letter",
  marginSize: "standard",
  includeSummary: true,
  includeTags: true,
  includeStructuredDetails: true,
  includeMetadata: true,
  pageBreakPerEntry: true,
  documentTitle: "Journal Reflections Archive",
};

export interface PdfExportOptions {
  readingSpeed?: ReadingSpeed;
  exportedAt?: Date;
  style?: Partial<PdfStyleOptions>;
}

/**
 * Returns journal entries whose timestamp falls within the last `days` calendar
 * days (inclusive of today), preserving input order. Invalid timestamps are excluded.
 */
export function filterEntriesLastNDays(
  entries: JournalEntry[],
  days = 30,
  referenceDate = new Date()
): JournalEntry[] {
  const safeDays = Math.max(1, Math.floor(days));
  const start = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate() - (safeDays - 1),
    0,
    0,
    0,
    0
  ).getTime();
  const end = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate(),
    23,
    59,
    59,
    999
  ).getTime();

  return entries.filter((entry) => {
    const ts = new Date(entry.timestamp).getTime();
    return Number.isFinite(ts) && ts >= start && ts <= end;
  });
}

export interface PdfSectionItem {
  label: string;
  value: string;
}

export interface PdfTableBlock {
  headers: string[];
  rows: string[][];
  colWeights?: number[];
}

export interface PdfDetailSection {
  title: string;
  items?: PdfSectionItem[];
  paragraphs?: Array<{ label: string; text: string }>;
  tables?: PdfTableBlock[];
}

export interface SingleEntryPdfModel {
  filename: string;
  title: string;
  category: string;
  sentiment: "positive" | "neutral" | "negative";
  sentimentLabel: string;
  formattedDate: string;
  exportedDateLabel: string;
  wordCount: number;
  readingTimeLabel: string;
  readingSpeedLabel: string;
  moodTags: string[];
  summary: string | null;
  content: string;
  audioNoteSummary: string | null;
  detailSections: PdfDetailSection[];
  entryId: string;
}

type RgbTuple = [number, number, number];

const SENTIMENT_ACCENT_RGB: Record<
  "positive" | "neutral" | "negative",
  RgbTuple
> = {
  positive: [5, 150, 105], // Emerald 600
  neutral: [217, 119, 6],  // Amber 600
  negative: [225, 29, 72], // Rose 600
};

const FIXED_ACCENT_RGB: Record<
  Exclude<PdfAccentColorOption, "sentiment">,
  RgbTuple
> = {
  emerald: [5, 150, 105],
  indigo: [79, 70, 229],
  amber: [217, 119, 6],
  slate: [51, 65, 85],
};

interface ResolvedThemePalette {
  pageBg: RgbTuple | null;
  surfaceBg: RgbTuple;
  tableHeaderBg: RgbTuple;
  borderColor: RgbTuple;
  primaryText: RgbTuple;
  secondaryText: RgbTuple;
  mutedText: RgbTuple;
  topBarHeight: number;
}

const THEME_PALETTES: Record<PdfThemePreset, ResolvedThemePalette> = {
  editorial: {
    pageBg: null,
    surfaceBg: [248, 250, 252],
    tableHeaderBg: [241, 245, 249],
    borderColor: [203, 213, 225],
    primaryText: [15, 23, 42],
    secondaryText: [30, 41, 59],
    mutedText: [100, 116, 139],
    topBarHeight: 6,
  },
  minimal: {
    pageBg: null,
    surfaceBg: [250, 250, 250],
    tableHeaderBg: [244, 244, 245],
    borderColor: [228, 228, 231],
    primaryText: [24, 24, 27],
    secondaryText: [63, 63, 70],
    mutedText: [113, 113, 122],
    topBarHeight: 3,
  },
  botanical: {
    pageBg: [252, 252, 249],
    surfaceBg: [242, 247, 244],
    tableHeaderBg: [232, 241, 236],
    borderColor: [187, 214, 199],
    primaryText: [20, 40, 31],
    secondaryText: [38, 63, 52],
    mutedText: [88, 116, 103],
    topBarHeight: 7,
  },
  monochrome: {
    pageBg: null,
    surfaceBg: [245, 245, 245],
    tableHeaderBg: [232, 232, 232],
    borderColor: [180, 180, 180],
    primaryText: [15, 15, 15],
    secondaryText: [45, 45, 45],
    mutedText: [95, 95, 95],
    topBarHeight: 4,
  },
};

const MARGIN_POINTS: Record<PdfMarginPreset, number> = {
  narrow: 36,
  standard: 48,
  wide: 64,
};

const FONT_SCALE: Record<
  PdfFontSizePreset,
  { bodySize: number; lineHeight: number; titleSize: number; summarySize: number }
> = {
  compact: { bodySize: 9.5, lineHeight: 13, titleSize: 16.5, summarySize: 9.5 },
  standard: { bodySize: 11, lineHeight: 15, titleSize: 19, summarySize: 11 },
  large: { bodySize: 12.5, lineHeight: 17.5, titleSize: 21.5, summarySize: 12 },
};

const VALID_THEMES = new Set<PdfThemePreset>([
  "editorial",
  "minimal",
  "botanical",
  "monochrome",
]);
const VALID_FONT_FAMILIES = new Set<PdfFontFamily>(["serif", "sans", "mono"]);
const VALID_FONT_SIZES = new Set<PdfFontSizePreset>([
  "compact",
  "standard",
  "large",
]);
const VALID_ACCENT_COLORS = new Set<PdfAccentColorOption>([
  "sentiment",
  "emerald",
  "indigo",
  "amber",
  "slate",
]);
const VALID_PAGE_FORMATS = new Set<PdfPageFormat>(["letter", "a4"]);
const VALID_MARGINS = new Set<PdfMarginPreset>(["narrow", "standard", "wide"]);

export function normalizePdfStyleOptions(
  raw?: Partial<PdfStyleOptions> | null
): PdfStyleOptions {
  if (!raw || typeof raw !== "object") {
    return { ...DEFAULT_PDF_STYLE_OPTIONS };
  }

  const theme = VALID_THEMES.has(raw.theme as PdfThemePreset)
    ? (raw.theme as PdfThemePreset)
    : DEFAULT_PDF_STYLE_OPTIONS.theme;

  const fontFamily = VALID_FONT_FAMILIES.has(raw.fontFamily as PdfFontFamily)
    ? (raw.fontFamily as PdfFontFamily)
    : DEFAULT_PDF_STYLE_OPTIONS.fontFamily;

  const fontSize = VALID_FONT_SIZES.has(raw.fontSize as PdfFontSizePreset)
    ? (raw.fontSize as PdfFontSizePreset)
    : DEFAULT_PDF_STYLE_OPTIONS.fontSize;

  const accentColor = VALID_ACCENT_COLORS.has(
    raw.accentColor as PdfAccentColorOption
  )
    ? (raw.accentColor as PdfAccentColorOption)
    : DEFAULT_PDF_STYLE_OPTIONS.accentColor;

  const pageFormat = VALID_PAGE_FORMATS.has(raw.pageFormat as PdfPageFormat)
    ? (raw.pageFormat as PdfPageFormat)
    : DEFAULT_PDF_STYLE_OPTIONS.pageFormat;

  const marginSize = VALID_MARGINS.has(raw.marginSize as PdfMarginPreset)
    ? (raw.marginSize as PdfMarginPreset)
    : DEFAULT_PDF_STYLE_OPTIONS.marginSize;

  const documentTitle =
    typeof raw.documentTitle === "string" && raw.documentTitle.trim().length > 0
      ? sanitizePdfText(raw.documentTitle).slice(0, 80) ||
        DEFAULT_PDF_STYLE_OPTIONS.documentTitle
      : DEFAULT_PDF_STYLE_OPTIONS.documentTitle;

  return {
    theme,
    fontFamily,
    fontSize,
    accentColor,
    pageFormat,
    marginSize,
    includeSummary:
      typeof raw.includeSummary === "boolean"
        ? raw.includeSummary
        : DEFAULT_PDF_STYLE_OPTIONS.includeSummary,
    includeTags:
      typeof raw.includeTags === "boolean"
        ? raw.includeTags
        : DEFAULT_PDF_STYLE_OPTIONS.includeTags,
    includeStructuredDetails:
      typeof raw.includeStructuredDetails === "boolean"
        ? raw.includeStructuredDetails
        : DEFAULT_PDF_STYLE_OPTIONS.includeStructuredDetails,
    includeMetadata:
      typeof raw.includeMetadata === "boolean"
        ? raw.includeMetadata
        : DEFAULT_PDF_STYLE_OPTIONS.includeMetadata,
    pageBreakPerEntry:
      typeof raw.pageBreakPerEntry === "boolean"
        ? raw.pageBreakPerEntry
        : DEFAULT_PDF_STYLE_OPTIONS.pageBreakPerEntry,
    documentTitle,
  };
}

export function readPersistedPdfStyleOptions(): PdfStyleOptions {
  if (typeof window === "undefined" || !window.localStorage) {
    return { ...DEFAULT_PDF_STYLE_OPTIONS };
  }
  try {
    const raw = window.localStorage.getItem(PDF_STYLE_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PDF_STYLE_OPTIONS };
    const parsed = JSON.parse(raw);
    return normalizePdfStyleOptions(parsed);
  } catch {
    return { ...DEFAULT_PDF_STYLE_OPTIONS };
  }
}

export function writePersistedPdfStyleOptions(
  options: Partial<PdfStyleOptions>
): PdfStyleOptions {
  const normalized = normalizePdfStyleOptions(options);
  if (typeof window !== "undefined" && window.localStorage) {
    try {
      window.localStorage.setItem(
        PDF_STYLE_STORAGE_KEY,
        JSON.stringify(normalized)
      );
    } catch {
      // Ignore storage quota errors
    }
  }
  return normalized;
}

function resolveJsPdfFonts(family: PdfFontFamily): {
  heading: "helvetica" | "times" | "courier";
  body: "helvetica" | "times" | "courier";
} {
  switch (family) {
    case "sans":
      return { heading: "helvetica", body: "helvetica" };
    case "mono":
      return { heading: "courier", body: "courier" };
    case "serif":
    default:
      return { heading: "helvetica", body: "times" };
  }
}

function resolveEntryAccentRgb(
  sentiment: "positive" | "neutral" | "negative",
  style: PdfStyleOptions
): RgbTuple {
  if (style.theme === "monochrome") {
    return [35, 35, 35];
  }
  if (style.accentColor === "sentiment") {
    return SENTIMENT_ACCENT_RGB[sentiment];
  }
  return FIXED_ACCENT_RGB[style.accentColor];
}

/**
 * Normalizes text for built-in PDF Type1 fonts (WinAnsi-safe), preserving readable
 * typography while replacing unsupported emojis or exotic Unicode symbols cleanly.
 */
export function sanitizePdfText(value: unknown): string {
  if (value === null || value === undefined) return "";
  const raw = String(value)
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\u2026/g, "...")
    .replace(/\u00A0/g, " ")
    .replace(/\u2192/g, "->")
    .replace(/\u2248/g, "~");

  // Strip surrogate pairs / non-WinAnsi characters that Type1 Helvetica cannot encode cleanly
  let safe = "";
  for (const ch of raw) {
    const code = ch.codePointAt(0) ?? 0;
    if (
      ch === "\n" ||
      ch === "\t" ||
      (code >= 0x20 && code <= 0x7e) ||
      (code >= 0xa0 && code <= 0xff) ||
      code === 0x2022 // bullet
    ) {
      safe += ch;
    }
  }
  return safe.replace(/[ \t]+\n/g, "\n").trim();
}

function formatLocalDateStamp(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function buildSingleEntryPdfFilename(
  entry: JournalEntry,
  exportedAt: Date = new Date()
): string {
  const parsed = new Date(entry.timestamp);
  const dateSlug = Number.isNaN(parsed.getTime())
    ? formatLocalDateStamp(exportedAt)
    : formatLocalDateStamp(parsed);
  const categorySlug =
    String(entry.category || "entry")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "entry";
  const shortId =
    String(entry.id || "item")
      .replace(/[^a-zA-Z0-9_-]/g, "")
      .slice(0, 8) || "item";
  return `journal-entry-${categorySlug}-${dateSlug}-${shortId}.pdf`;
}

export function buildBatchPdfFilename(
  documentTitle: string,
  exportedAt: Date = new Date()
): string {
  const slug =
    sanitizePdfText(documentTitle)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 36) || "journal-reflections";
  return `${slug}-${formatLocalDateStamp(exportedAt)}.pdf`;
}

/**
 * Builds a structured, UI-agnostic document model for exporting a single journal reflection card to PDF.
 */
export function buildSingleEntryPdfModel(
  entry: JournalEntry,
  options: PdfExportOptions = {}
): SingleEntryPdfModel {
  const exportedAt = options.exportedAt ?? new Date();
  const speed = normalizeReadingSpeed(options.readingSpeed);
  const wpm = getReadingSpeedWpm(speed);
  const readingTime = estimateEntryReadingTime(entry, speed);

  const parsedDate = new Date(entry.timestamp);
  const formattedDate = Number.isNaN(parsedDate.getTime())
    ? sanitizePdfText(entry.timestamp || "Unknown Date")
    : parsedDate.toLocaleDateString("en-US", {
        weekday: "long",
        year: "numeric",
        month: "long",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });

  const exportedDateLabel = exportedAt.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });

  const sentiment = (
    entry.sentiment === "positive" ||
    entry.sentiment === "negative" ||
    entry.sentiment === "neutral"
      ? entry.sentiment
      : "neutral"
  ) as "positive" | "neutral" | "negative";

  const sentimentLabel =
    sentiment === "positive"
      ? "Positive"
      : sentiment === "negative"
        ? "Negative"
        : "Neutral";

  const moodTags = (entry.moodTags || [])
    .map((t) => sanitizePdfText(normalizeTag(t)))
    .filter((t) => t.length > 1);

  const summaryRaw = entry.summary?.trim() || "";
  const summary =
    summaryRaw && (hasGeneratedSummary(summaryRaw) || !entry.content?.trim())
      ? sanitizePdfText(summaryRaw)
      : summaryRaw
        ? sanitizePdfText(summaryRaw)
        : null;

  const content = sanitizePdfText(entry.content || "");

  const audioNoteSummary = entry.audioNote
    ? `Voice reflection attached (${Math.max(1, Math.round(entry.audioNote.durationSeconds || 0))}s recorded${
        entry.audioNote.recordedAt
          ? ` on ${new Date(entry.audioNote.recordedAt).toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
              year: "numeric",
            })}`
          : ""
      })`
    : null;

  const detailSections: PdfDetailSection[] = [];

  if (entry.category === "Dream" && entry.dreamDetails) {
    const d = entry.dreamDetails;
    const items: PdfSectionItem[] = [
      { label: "Sleep Quality", value: sanitizePdfText(d.sleepQuality || "N/A") },
      { label: "Time Woke", value: sanitizePdfText(d.timeWokeUp || "N/A") },
      { label: "Dream Nature", value: sanitizePdfText(d.dreamCategory || "N/A") },
      { label: "Lucidity", value: sanitizePdfText(d.lucidityLevel || "N/A") },
      { label: "Waking Intensity", value: `${d.intensity ?? 5} / 10` },
    ];
    const emotions = [...(d.keyEmotions || []), d.otherEmotion]
      .map(sanitizePdfText)
      .filter(Boolean)
      .join(", ");
    if (emotions) items.push({ label: "Key Emotions", value: emotions });
    if (d.realityCheckUsed) {
      items.push({
        label: "Reality Check Anchor",
        value: sanitizePdfText(d.realityCheckUsed),
      });
    }

    const paragraphs: Array<{ label: string; text: string }> = [];
    if (d.symbols) paragraphs.push({ label: "Symbols & Motifs", text: sanitizePdfText(d.symbols) });
    if (d.peopleOrAnimals) {
      paragraphs.push({ label: "People or Animals", text: sanitizePdfText(d.peopleOrAnimals) });
    }
    if (d.places) paragraphs.push({ label: "Places & Settings", text: sanitizePdfText(d.places) });
    if (d.meaningReflection) {
      paragraphs.push({
        label: "Personal Meaning Reflection",
        text: sanitizePdfText(d.meaningReflection),
      });
    }

    detailSections.push({
      title: "Dream Details & Subconscious Indices",
      items,
      paragraphs,
    });
  } else if (entry.category === "Gratitude" && entry.gratitudeDetails) {
    const g = entry.gratitudeDetails;
    const paragraphs: Array<{ label: string; text: string }> = [];
    if (g.gratefulFor) {
      paragraphs.push({ label: "Grateful For", text: sanitizePdfText(g.gratefulFor) });
    }
    if (g.smallWin) {
      paragraphs.push({ label: "Small Win", text: sanitizePdfText(g.smallWin) });
    }
    if (g.improvementGoal) {
      paragraphs.push({
        label: "Improvement Focus",
        text: sanitizePdfText(g.improvementGoal),
      });
    }
    if (paragraphs.length > 0) {
      detailSections.push({
        title: "Gratitude & Daily Growth",
        paragraphs,
      });
    }
  } else if (entry.category === "SWOT" && entry.swotDetails) {
    const sw = entry.swotDetails;
    const items: PdfSectionItem[] = [
      { label: "Strength Score", value: `${sw.strengthLevel ?? 5} / 10` },
      { label: "Weakness Impact", value: `${sw.weaknessImpact ?? 5} / 10` },
      { label: "Opportunity Potential", value: `${sw.opportunityPotential ?? 5} / 10` },
      { label: "Threat Severity", value: `${sw.threatSeverity ?? 5} / 10` },
    ];
    const paragraphs: Array<{ label: string; text: string }> = [];
    if (sw.objective) {
      paragraphs.push({ label: "Strategic Objective", text: sanitizePdfText(sw.objective) });
    }
    const quadList = (arr: string[] | undefined) =>
      (arr || []).map(sanitizePdfText).filter(Boolean).join(" | ") || "None logged";
    paragraphs.push({ label: "Strengths", text: quadList(sw.strengths) });
    paragraphs.push({ label: "Weaknesses", text: quadList(sw.weaknesses) });
    paragraphs.push({ label: "Opportunities", text: quadList(sw.opportunities) });
    paragraphs.push({ label: "Threats", text: quadList(sw.threats) });
    if (sw.reflection) {
      paragraphs.push({ label: "Strategic Reflection", text: sanitizePdfText(sw.reflection) });
    }

    const tables: PdfTableBlock[] = [];
    if (sw.actionPlan && sw.actionPlan.length > 0) {
      tables.push({
        headers: ["Target", "Action Item", "Deadline", "Status"],
        colWeights: [2, 3, 1.5, 1.3],
        rows: sw.actionPlan.map((row) => [
          sanitizePdfText(row.problem || "-"),
          sanitizePdfText(row.action || "-"),
          sanitizePdfText(row.deadline || "-"),
          sanitizePdfText((row.status || "pending").toUpperCase()),
        ]),
      });
    }

    detailSections.push({
      title: "Strategic SWOT Analysis",
      items,
      paragraphs,
      tables,
    });
  } else if (entry.category === "Calling" && entry.callingDetails) {
    const cd = entry.callingDetails;
    const items: PdfSectionItem[] = [
      { label: "Life Alignment", value: `${cd.lifeAlignment ?? 5} / 10` },
      { label: "Mental Clarity", value: `${cd.mentalClarity ?? 5} / 10` },
      { label: "Emotional Stability", value: `${cd.emotionalStability ?? 5} / 10` },
      { label: "Purpose Direction", value: `${cd.purposeDirection ?? 5} / 10` },
      { label: "Discipline", value: `${cd.disciplineConsistency ?? 5} / 10` },
    ];
    const paragraphs: Array<{ label: string; text: string }> = [];
    if (cd.purpose) {
      paragraphs.push({ label: "Declared Purpose", text: sanitizePdfText(cd.purpose) });
    }
    if (cd.callingSignals) {
      paragraphs.push({
        label: "Subconscious Signals Observed",
        text: sanitizePdfText(cd.callingSignals),
      });
    }
    for (const q of cd.reflectionQuestions || []) {
      if (q.answer?.trim()) {
        paragraphs.push({
          label: sanitizePdfText(q.question || "Reflection"),
          text: sanitizePdfText(q.answer),
        });
      }
    }
    if (cd.nextStep) {
      paragraphs.push({
        label: "Next Alignment Step",
        text: sanitizePdfText(cd.nextStep),
      });
    }

    const tables: PdfTableBlock[] = [];
    if (cd.identityComparison && cd.identityComparison.length > 0) {
      tables.push({
        headers: ["Area", "Past Self", "Present Self", "Future Target"],
        colWeights: [1.5, 2, 2, 2],
        rows: cd.identityComparison.map((row) => [
          sanitizePdfText(row.area || "-"),
          sanitizePdfText(row.pastSelf || "N/A"),
          sanitizePdfText(row.presentSelf || "N/A"),
          sanitizePdfText(row.futureDirection || "N/A"),
        ]),
      });
    }
    if (cd.emotionalTracker && cd.emotionalTracker.length > 0) {
      tables.push({
        headers: ["Emotion", "Past Frequency", "Present Frequency", "Desired State"],
        colWeights: [1.8, 1.5, 1.5, 1.8],
        rows: cd.emotionalTracker.map((row) => [
          sanitizePdfText(row.emotion || "-"),
          sanitizePdfText(row.pastFrequency || "-"),
          sanitizePdfText(row.presentFrequency || "-"),
          sanitizePdfText(row.desiredState || "-"),
        ]),
      });
    }

    detailSections.push({
      title: "Identity Evolution & Calling Alignment",
      items,
      paragraphs,
      tables,
    });
  } else if (entry.category === "Decision" && entry.decisionDetails) {
    const dec = entry.decisionDetails;
    const paragraphs: Array<{ label: string; text: string }> = [];
    if (dec.decisionTitle) {
      paragraphs.push({ label: "Decision Focus", text: sanitizePdfText(dec.decisionTitle) });
    }

    const tables: PdfTableBlock[] = [];
    if (dec.optionsComparison && dec.optionsComparison.length > 0) {
      tables.push({
        headers: ["Option", "Benefits", "Risks", "Long-Term", "Vibe"],
        colWeights: [1.5, 2, 2, 1.8, 1.4],
        rows: dec.optionsComparison.map((row) => [
          sanitizePdfText(row.option || "-"),
          sanitizePdfText(row.benefits || "N/A"),
          sanitizePdfText(row.risks || "N/A"),
          sanitizePdfText(row.longTermImpact || "N/A"),
          sanitizePdfText(row.emotionalFeeling || "N/A"),
        ]),
      });
    }
    if (dec.decisionHeatmap && dec.decisionHeatmap.length > 0) {
      tables.push({
        headers: ["Decision Factor", "Option 1", "Option 2", "Option 3"],
        colWeights: [2.5, 1.2, 1.2, 1.2],
        rows: dec.decisionHeatmap.map((row) => [
          sanitizePdfText(row.factor || "-"),
          `${row.option1Rating ?? 5} / 10`,
          `${row.option2Rating ?? 5} / 10`,
          `${row.option3Rating ?? 5} / 10`,
        ]),
      });
    }

    if (dec.finalReflection) {
      paragraphs.push({
        label: "Final Decision Reflection",
        text: sanitizePdfText(dec.finalReflection),
      });
    }

    detailSections.push({
      title: "Weighted Decision Matrix",
      paragraphs,
      tables,
    });
  } else if (entry.category === "Habit" && entry.habitDetails) {
    const hd = entry.habitDetails;
    const paragraphs: Array<{ label: string; text: string }> = [];
    if (hd.habitName) {
      paragraphs.push({ label: "Habit Focus", text: sanitizePdfText(hd.habitName) });
    }

    const tables: PdfTableBlock[] = [];
    if (hd.triggerAnalysis && hd.triggerAnalysis.length > 0) {
      tables.push({
        headers: ["Trigger", "Emotion", "Action Taken", "Outcome"],
        colWeights: [1.8, 1.5, 2, 2],
        rows: hd.triggerAnalysis.map((row) => [
          sanitizePdfText(row.trigger || "-"),
          sanitizePdfText(row.emotion || "-"),
          sanitizePdfText(row.actionTaken || "-"),
          sanitizePdfText(row.result || "-"),
        ]),
      });
    }
    if (hd.weeklyVisualization && hd.weeklyVisualization.length > 0) {
      tables.push({
        headers: ["Day", "Energy", "Focus", "Mood", "Discipline"],
        colWeights: [1.3, 1.2, 1.2, 1.2, 1.2],
        rows: hd.weeklyVisualization.map((row) => [
          sanitizePdfText(row.day || "-"),
          sanitizePdfText(row.energy || "-"),
          sanitizePdfText(row.focus || "-"),
          sanitizePdfText(row.mood || "-"),
          sanitizePdfText(row.discipline || "-"),
        ]),
      });
    }

    if (hd.insight) {
      paragraphs.push({
        label: "Core Habit Insight",
        text: sanitizePdfText(hd.insight),
      });
    }

    detailSections.push({
      title: "Habit Loops & Trigger Map",
      paragraphs,
      tables,
    });
  }

  return {
    filename: buildSingleEntryPdfFilename(entry, exportedAt),
    title: sanitizePdfText(getEntryDisplayTitle(entry)) || `${entry.category} Reflection`,
    category: sanitizePdfText(entry.category || "Journal"),
    sentiment,
    sentimentLabel,
    formattedDate: sanitizePdfText(formattedDate),
    exportedDateLabel: sanitizePdfText(exportedDateLabel),
    wordCount: readingTime.wordCount,
    readingTimeLabel: sanitizePdfText(readingTime.label),
    readingSpeedLabel: `${wpm} WPM`,
    moodTags,
    summary,
    content,
    audioNoteSummary,
    detailSections,
    entryId: sanitizePdfText(entry.id),
  };
}

interface PdfRenderCursor {
  doc: jsPDF;
  pageWidth: number;
  pageHeight: number;
  marginX: number;
  topMargin: number;
  bottomMargin: number;
  contentWidth: number;
  maxY: number;
  y: number;
  style: PdfStyleOptions;
  palette: ResolvedThemePalette;
  fonts: {
    heading: "helvetica" | "times" | "courier";
    body: "helvetica" | "times" | "courier";
  };
  scale: {
    bodySize: number;
    lineHeight: number;
    titleSize: number;
    summarySize: number;
  };
}

function paintPageChrome(
  cursor: PdfRenderCursor,
  accentRgb: RgbTuple
): void {
  const { doc, pageWidth, pageHeight, palette } = cursor;
  if (palette.pageBg) {
    doc.setFillColor(palette.pageBg[0], palette.pageBg[1], palette.pageBg[2]);
    doc.rect(0, 0, pageWidth, pageHeight, "F");
  }
  doc.setFillColor(accentRgb[0], accentRgb[1], accentRgb[2]);
  doc.rect(0, 0, pageWidth, palette.topBarHeight, "F");
}

function ensureCursorSpace(
  cursor: PdfRenderCursor,
  neededHeight: number,
  accentRgb: RgbTuple
): void {
  if (cursor.y + neededHeight <= cursor.maxY) return;
  cursor.doc.addPage();
  paintPageChrome(cursor, accentRgb);
  cursor.y = cursor.topMargin;
}

function renderEntryModelIntoCursor(
  cursor: PdfRenderCursor,
  model: SingleEntryPdfModel
): void {
  const { doc, pageWidth, marginX, contentWidth, style, palette, fonts, scale } =
    cursor;
  const accentRgb = resolveEntryAccentRgb(model.sentiment, style);

  // Header metadata kicker
  ensureCursorSpace(cursor, 52, accentRgb);
  doc.setFont(fonts.heading, "bold");
  doc.setFontSize(9);
  doc.setTextColor(accentRgb[0], accentRgb[1], accentRgb[2]);
  const headerKicker = style.includeMetadata
    ? `${model.category.toUpperCase()}  |  SENTIMENT: ${model.sentimentLabel.toUpperCase()}`
    : model.category.toUpperCase();
  doc.text(headerKicker, marginX, cursor.y);
  cursor.y += 14;

  if (style.includeMetadata) {
    doc.setFont(fonts.heading, "normal");
    doc.setFontSize(9);
    doc.setTextColor(
      palette.mutedText[0],
      palette.mutedText[1],
      palette.mutedText[2]
    );
    const metaParts = [
      model.formattedDate,
      `${model.wordCount} ${model.wordCount === 1 ? "word" : "words"}`,
      `${model.readingTimeLabel} (${model.readingSpeedLabel})`,
    ].filter(Boolean);
    const metaLines = doc.splitTextToSize(
      metaParts.join("  ·  "),
      contentWidth
    ) as string[];
    doc.text(metaLines, marginX, cursor.y);
    cursor.y += metaLines.length * 12 + 8;
  }

  // Document / Entry Title
  doc.setFont(fonts.heading, "bold");
  doc.setFontSize(scale.titleSize);
  doc.setTextColor(
    palette.primaryText[0],
    palette.primaryText[1],
    palette.primaryText[2]
  );
  const titleLines = doc.splitTextToSize(model.title, contentWidth) as string[];
  const titleLineStep = Math.round(scale.titleSize * 1.22);
  ensureCursorSpace(cursor, titleLines.length * titleLineStep + 8, accentRgb);
  doc.text(titleLines, marginX, cursor.y);
  cursor.y += titleLines.length * titleLineStep + 4;

  // Mood Tags
  if (style.includeTags && model.moodTags.length > 0) {
    doc.setFont("courier", "normal");
    doc.setFontSize(9);
    doc.setTextColor(
      palette.mutedText[0],
      palette.mutedText[1],
      palette.mutedText[2]
    );
    const tagLines = doc.splitTextToSize(
      model.moodTags.join("   "),
      contentWidth
    ) as string[];
    ensureCursorSpace(cursor, tagLines.length * 12 + 8, accentRgb);
    doc.text(tagLines, marginX, cursor.y);
    cursor.y += tagLines.length * 12 + 8;
  }

  // Divider line
  doc.setDrawColor(
    palette.borderColor[0],
    palette.borderColor[1],
    palette.borderColor[2]
  );
  doc.setLineWidth(0.75);
  doc.line(marginX, cursor.y, pageWidth - marginX, cursor.y);
  cursor.y += 18;

  // Summary Box
  if (style.includeSummary && model.summary) {
    doc.setFont(fonts.body, "italic");
    doc.setFontSize(scale.summarySize);
    const summaryTextLines = doc.splitTextToSize(
      `"${model.summary}"`,
      contentWidth - 24
    ) as string[];
    const summaryLineStep = Math.round(scale.summarySize * 1.32);
    const boxHeight = 26 + summaryTextLines.length * summaryLineStep + 10;
    ensureCursorSpace(cursor, boxHeight + 12, accentRgb);

    doc.setFillColor(
      palette.surfaceBg[0],
      palette.surfaceBg[1],
      palette.surfaceBg[2]
    );
    doc.setDrawColor(
      palette.borderColor[0],
      palette.borderColor[1],
      palette.borderColor[2]
    );
    doc.roundedRect(marginX, cursor.y, contentWidth, boxHeight, 6, 6, "FD");

    doc.setFont(fonts.heading, "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(
      palette.mutedText[0],
      palette.mutedText[1],
      palette.mutedText[2]
    );
    doc.text("SUMMARY", marginX + 12, cursor.y + 16);

    doc.setFont(fonts.body, "italic");
    doc.setFontSize(scale.summarySize);
    doc.setTextColor(
      palette.secondaryText[0],
      palette.secondaryText[1],
      palette.secondaryText[2]
    );
    doc.text(summaryTextLines, marginX + 12, cursor.y + 32);

    cursor.y += boxHeight + 18;
  }

  // Reflection Content Section
  ensureCursorSpace(cursor, 34, accentRgb);
  doc.setFont(fonts.heading, "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(
    palette.mutedText[0],
    palette.mutedText[1],
    palette.mutedText[2]
  );
  doc.text("REFLECTION CONTENT", marginX, cursor.y);
  cursor.y += 15;

  if (model.content) {
    doc.setFont(fonts.body, "normal");
    doc.setFontSize(scale.bodySize);
    doc.setTextColor(
      palette.primaryText[0],
      palette.primaryText[1],
      palette.primaryText[2]
    );
    const paragraphs = model.content.split(/\n/);
    for (const para of paragraphs) {
      if (!para.trim()) {
        cursor.y += Math.round(scale.lineHeight * 0.55);
        continue;
      }
      const wrapped = doc.splitTextToSize(para, contentWidth) as string[];
      for (const line of wrapped) {
        ensureCursorSpace(cursor, scale.lineHeight, accentRgb);
        doc.text(line, marginX, cursor.y);
        cursor.y += scale.lineHeight;
      }
      cursor.y += 4;
    }
  } else {
    doc.setFont(fonts.heading, "italic");
    doc.setFontSize(Math.max(9, scale.bodySize - 1));
    doc.setTextColor(
      palette.mutedText[0],
      palette.mutedText[1],
      palette.mutedText[2]
    );
    doc.text(
      "No additional freeform narrative recorded beyond the structured details below.",
      marginX,
      cursor.y
    );
    cursor.y += 16;
  }

  // Audio note reference
  if (style.includeMetadata && model.audioNoteSummary) {
    ensureCursorSpace(cursor, 24, accentRgb);
    cursor.y += 4;
    doc.setFont(fonts.heading, "normal");
    doc.setFontSize(9.5);
    doc.setTextColor(
      palette.mutedText[0],
      palette.mutedText[1],
      palette.mutedText[2]
    );
    doc.text(`Audio Note: ${model.audioNoteSummary}`, marginX, cursor.y);
    cursor.y += 16;
  }

  // Structured Category Details Sections
  if (style.includeStructuredDetails) {
    for (const section of model.detailSections) {
      cursor.y += 8;
      ensureCursorSpace(cursor, 44, accentRgb);
      doc.setDrawColor(
        palette.borderColor[0],
        palette.borderColor[1],
        palette.borderColor[2]
      );
      doc.setLineWidth(0.75);
      doc.line(marginX, cursor.y, pageWidth - marginX, cursor.y);
      cursor.y += 16;

      doc.setFont(fonts.heading, "bold");
      doc.setFontSize(10.5);
      doc.setTextColor(
        palette.secondaryText[0],
        palette.secondaryText[1],
        palette.secondaryText[2]
      );
      doc.text(section.title.toUpperCase(), marginX, cursor.y);
      cursor.y += 16;

      // Key-value metric grid (2 columns)
      if (section.items && section.items.length > 0) {
        const colWidth = (contentWidth - 16) / 2;
        for (let i = 0; i < section.items.length; i += 2) {
          const left = section.items[i];
          const right = section.items[i + 1];
          const leftLines = doc.splitTextToSize(
            left.value,
            colWidth - 12
          ) as string[];
          const rightLines = right
            ? (doc.splitTextToSize(right.value, colWidth - 12) as string[])
            : [];
          const rowLines = Math.max(leftLines.length, rightLines.length, 1);
          const rowHeight = 16 + rowLines * 12 + 8;

          ensureCursorSpace(cursor, rowHeight + 4, accentRgb);

          const drawMetricCell = (
            x: number,
            item: PdfSectionItem,
            lines: string[]
          ) => {
            doc.setFillColor(
              palette.surfaceBg[0],
              palette.surfaceBg[1],
              palette.surfaceBg[2]
            );
            doc.setDrawColor(
              palette.borderColor[0],
              palette.borderColor[1],
              palette.borderColor[2]
            );
            doc.roundedRect(x, cursor.y, colWidth, rowHeight, 4, 4, "FD");
            doc.setFont(fonts.heading, "bold");
            doc.setFontSize(8);
            doc.setTextColor(
              palette.mutedText[0],
              palette.mutedText[1],
              palette.mutedText[2]
            );
            doc.text(item.label.toUpperCase(), x + 8, cursor.y + 12);

            doc.setFont(fonts.heading, "bold");
            doc.setFontSize(9.5);
            doc.setTextColor(
              palette.primaryText[0],
              palette.primaryText[1],
              palette.primaryText[2]
            );
            doc.text(lines, x + 8, cursor.y + 25);
          };

          drawMetricCell(marginX, left, leftLines);
          if (right) {
            drawMetricCell(marginX + colWidth + 16, right, rightLines);
          }

          cursor.y += rowHeight + 8;
        }
      }

      // Sub-paragraphs
      if (section.paragraphs && section.paragraphs.length > 0) {
        const subFontSize = Math.max(9.5, scale.bodySize - 0.5);
        const subLineStep = Math.round(subFontSize * 1.3);
        for (const block of section.paragraphs) {
          doc.setFont(fonts.body, "normal");
          doc.setFontSize(subFontSize);
          const lines = doc.splitTextToSize(
            block.text,
            contentWidth - 16
          ) as string[];
          const blockHeight = 20 + lines.length * subLineStep + 6;
          ensureCursorSpace(cursor, blockHeight + 6, accentRgb);

          doc.setDrawColor(
            palette.borderColor[0],
            palette.borderColor[1],
            palette.borderColor[2]
          );
          doc.roundedRect(marginX, cursor.y, contentWidth, blockHeight, 4, 4, "S");

          doc.setFont(fonts.heading, "bold");
          doc.setFontSize(8);
          doc.setTextColor(
            palette.mutedText[0],
            palette.mutedText[1],
            palette.mutedText[2]
          );
          doc.text(block.label.toUpperCase(), marginX + 8, cursor.y + 13);

          doc.setFont(fonts.body, "normal");
          doc.setFontSize(subFontSize);
          doc.setTextColor(
            palette.primaryText[0],
            palette.primaryText[1],
            palette.primaryText[2]
          );
          doc.text(lines, marginX + 8, cursor.y + 27);

          cursor.y += blockHeight + 8;
        }
      }

      // Structured Tables
      if (section.tables && section.tables.length > 0) {
        for (const table of section.tables) {
          const weights =
            table.colWeights && table.colWeights.length === table.headers.length
              ? table.colWeights
              : table.headers.map(() => 1);
          const totalWeight = weights.reduce((sum, w) => sum + w, 0);
          const colWidths = weights.map((w) => (w / totalWeight) * contentWidth);

          const drawTableHeader = () => {
            ensureCursorSpace(cursor, 26, accentRgb);
            doc.setFillColor(
              palette.tableHeaderBg[0],
              palette.tableHeaderBg[1],
              palette.tableHeaderBg[2]
            );
            doc.setDrawColor(
              palette.borderColor[0],
              palette.borderColor[1],
              palette.borderColor[2]
            );
            doc.rect(marginX, cursor.y, contentWidth, 22, "FD");
            doc.setFont(fonts.heading, "bold");
            doc.setFontSize(8);
            doc.setTextColor(
              palette.secondaryText[0],
              palette.secondaryText[1],
              palette.secondaryText[2]
            );
            let cx = marginX;
            table.headers.forEach((header, idx) => {
              doc.text(header.toUpperCase(), cx + 6, cursor.y + 14);
              if (idx > 0) {
                doc.line(cx, cursor.y, cx, cursor.y + 22);
              }
              cx += colWidths[idx];
            });
            cursor.y += 22;
          };

          drawTableHeader();

          for (const row of table.rows) {
            doc.setFont(fonts.heading, "normal");
            doc.setFontSize(8.5);
            const wrappedCells = row.map((cell, idx) =>
              doc.splitTextToSize(
                cell || "-",
                Math.max(24, colWidths[idx] - 10)
              ) as string[]
            );
            const maxCellLines = Math.max(
              ...wrappedCells.map((c) => c.length),
              1
            );
            const rowHeight = maxCellLines * 11.5 + 10;

            if (cursor.y + rowHeight > cursor.maxY) {
              doc.addPage();
              paintPageChrome(cursor, accentRgb);
              cursor.y = cursor.topMargin;
              drawTableHeader();
            }

            doc.setDrawColor(
              palette.borderColor[0],
              palette.borderColor[1],
              palette.borderColor[2]
            );
            doc.rect(marginX, cursor.y, contentWidth, rowHeight, "S");
            doc.setTextColor(
              palette.secondaryText[0],
              palette.secondaryText[1],
              palette.secondaryText[2]
            );

            let cx = marginX;
            wrappedCells.forEach((cellLines, idx) => {
              doc.text(cellLines, cx + 5, cursor.y + 13);
              if (idx > 0) {
                doc.line(cx, cursor.y, cx, cursor.y + rowHeight);
              }
              cx += colWidths[idx];
            });

            cursor.y += rowHeight;
          }
          cursor.y += 10;
        }
      }
    }
  }
}

function createCursor(style: PdfStyleOptions): PdfRenderCursor {
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "pt",
    format: style.pageFormat,
    compress: true,
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = MARGIN_POINTS[style.marginSize];
  const topMargin = Math.max(42, marginX);
  const bottomMargin = 54;
  const contentWidth = pageWidth - marginX * 2;
  const maxY = pageHeight - bottomMargin;

  return {
    doc,
    pageWidth,
    pageHeight,
    marginX,
    topMargin,
    bottomMargin,
    contentWidth,
    maxY,
    y: topMargin,
    style,
    palette: THEME_PALETTES[style.theme],
    fonts: resolveJsPdfFonts(style.fontFamily),
    scale: FONT_SCALE[style.fontSize],
  };
}

function stampRunningFooters(
  cursor: PdfRenderCursor,
  leftFooterLabel: string,
  exportedDateLabel: string
): void {
  const { doc, pageWidth, pageHeight, marginX, palette } = cursor;
  const totalPages = doc.getNumberOfPages();
  for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
    doc.setPage(pageNum);
    const footerY = pageHeight - 28;
    doc.setDrawColor(
      palette.borderColor[0],
      palette.borderColor[1],
      palette.borderColor[2]
    );
    doc.setLineWidth(0.5);
    doc.line(marginX, footerY - 12, pageWidth - marginX, footerY - 12);

    doc.setFont("courier", "normal");
    doc.setFontSize(8);
    doc.setTextColor(
      palette.mutedText[0],
      palette.mutedText[1],
      palette.mutedText[2]
    );
    doc.text(leftFooterLabel, marginX, footerY);
    doc.text(
      `Page ${pageNum} of ${totalPages}  |  Exported ${exportedDateLabel}`,
      pageWidth - marginX,
      footerY,
      { align: "right" }
    );
  }
}

/**
 * Generates a cleanly formatted multi-page-aware jsPDF document for an individual reflection card.
 */
export function createSingleEntryPdfDocument(
  entry: JournalEntry,
  options: PdfExportOptions = {}
): { doc: jsPDF; model: SingleEntryPdfModel; appliedStyle: PdfStyleOptions } {
  const appliedStyle = normalizePdfStyleOptions(options.style);
  const model = buildSingleEntryPdfModel(entry, options);
  const cursor = createCursor(appliedStyle);
  const accentRgb = resolveEntryAccentRgb(model.sentiment, appliedStyle);

  paintPageChrome(cursor, accentRgb);
  renderEntryModelIntoCursor(cursor, model);
  stampRunningFooters(
    cursor,
    `Entry ID: ${model.entryId}`,
    model.exportedDateLabel
  );

  return { doc: cursor.doc, model, appliedStyle };
}

/**
 * Generates a cleanly formatted multi-entry jsPDF archive document with custom styling options.
 */
export function createJournalEntriesPdfDocument(
  entries: JournalEntry[],
  options: PdfExportOptions = {}
): {
  doc: jsPDF;
  filename: string;
  exportedCount: number;
  appliedStyle: PdfStyleOptions;
} {
  const exportedAt = options.exportedAt ?? new Date();
  const appliedStyle = normalizePdfStyleOptions(options.style);
  const cursor = createCursor(appliedStyle);
  const exportedDateLabel = exportedAt.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });

  const collectionAccent = resolveEntryAccentRgb("positive", appliedStyle);
  paintPageChrome(cursor, collectionAccent);

  // Collection Banner Header on Page 1
  const { doc, pageWidth, marginX, contentWidth, palette, fonts } = cursor;
  doc.setFont(fonts.heading, "bold");
  doc.setFontSize(9);
  doc.setTextColor(
    collectionAccent[0],
    collectionAccent[1],
    collectionAccent[2]
  );
  doc.text("JOURNAL COLLECTION EXPORT", marginX, cursor.y);
  cursor.y += 16;

  doc.setFont(fonts.heading, "bold");
  doc.setFontSize(22);
  doc.setTextColor(
    palette.primaryText[0],
    palette.primaryText[1],
    palette.primaryText[2]
  );
  const titleLines = doc.splitTextToSize(
    appliedStyle.documentTitle,
    contentWidth
  ) as string[];
  doc.text(titleLines, marginX, cursor.y);
  cursor.y += titleLines.length * 25 + 4;

  doc.setFont(fonts.heading, "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(
    palette.mutedText[0],
    palette.mutedText[1],
    palette.mutedText[2]
  );
  doc.text(
    `${entries.length} ${entries.length === 1 ? "reflection" : "reflections"}  ·  ${exportedDateLabel}  ·  ${appliedStyle.theme.toUpperCase()} / ${appliedStyle.fontFamily.toUpperCase()}`,
    marginX,
    cursor.y
  );
  cursor.y += 16;

  doc.setDrawColor(
    palette.borderColor[0],
    palette.borderColor[1],
    palette.borderColor[2]
  );
  doc.setLineWidth(1);
  doc.line(marginX, cursor.y, pageWidth - marginX, cursor.y);
  cursor.y += 22;

  if (entries.length === 0) {
    doc.setFont(fonts.body, "italic");
    doc.setFontSize(11);
    doc.setTextColor(
      palette.mutedText[0],
      palette.mutedText[1],
      palette.mutedText[2]
    );
    doc.text(
      "No journal reflections matched the selected export filter.",
      marginX,
      cursor.y
    );
  } else {
    entries.forEach((entry, index) => {
      const model = buildSingleEntryPdfModel(entry, options);
      const entryAccent = resolveEntryAccentRgb(model.sentiment, appliedStyle);

      if (index > 0) {
        if (appliedStyle.pageBreakPerEntry) {
          doc.addPage();
          paintPageChrome(cursor, entryAccent);
          cursor.y = cursor.topMargin;
        } else {
          cursor.y += 14;
          ensureCursorSpace(cursor, 96, entryAccent);
          doc.setDrawColor(
            palette.borderColor[0],
            palette.borderColor[1],
            palette.borderColor[2]
          );
          doc.setLineWidth(1);
          doc.line(marginX, cursor.y, pageWidth - marginX, cursor.y);
          cursor.y += 20;
        }
      }

      renderEntryModelIntoCursor(cursor, model);
    });
  }

  stampRunningFooters(cursor, appliedStyle.documentTitle, exportedDateLabel);

  return {
    doc,
    filename: buildBatchPdfFilename(appliedStyle.documentTitle, exportedAt),
    exportedCount: entries.length,
    appliedStyle,
  };
}

function triggerPdfBlobDownload(doc: jsPDF, filename: string): void {
  const pdfBlob = doc.output("blob");
  const url = URL.createObjectURL(pdfBlob);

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
}

/**
 * Generates and downloads a cleanly formatted PDF document for an individual journal entry card.
 */
export function downloadSingleEntryPdf(
  entry: JournalEntry,
  options: PdfExportOptions = {}
): { filename: string; pageCount: number } {
  const { doc, model } = createSingleEntryPdfDocument(entry, options);
  const pageCount = doc.getNumberOfPages();
  triggerPdfBlobDownload(doc, model.filename);
  return { filename: model.filename, pageCount };
}

/**
 * Generates and downloads a styled multi-entry PDF document for a list of journal entries.
 */
export function downloadJournalEntriesPdf(
  entries: JournalEntry[],
  options: PdfExportOptions = {}
): { filename: string; pageCount: number; exportedCount: number } {
  const { doc, filename, exportedCount } = createJournalEntriesPdfDocument(
    entries,
    options
  );
  const pageCount = doc.getNumberOfPages();
  triggerPdfBlobDownload(doc, filename);
  return { filename, pageCount, exportedCount };
}
