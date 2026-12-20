import { describe, expect, it } from "vitest";
import {
  DEFAULT_PDF_STYLE_OPTIONS,
  buildBatchPdfFilename,
  buildSingleEntryPdfFilename,
  buildSingleEntryPdfModel,
  createJournalEntriesPdfDocument,
  createSingleEntryPdfDocument,
  filterEntriesLastNDays,
  normalizePdfStyleOptions,
  sanitizePdfText,
} from "./pdfExport";
import { JournalEntry } from "./types";

function makeSampleEntry(overrides: Partial<JournalEntry> = {}): JournalEntry {
  return {
    id: "pdf-12345678-abcd",
    timestamp: "2026-12-10T15:30:00.000Z",
    category: "Dream",
    content: "Walked across a quiet glass bridge above misty pine valleys at sunrise.\n\nFelt completely steady and aware.",
    sentiment: "positive",
    moodTags: ["#lucid", "#clarity"],
    summary: "Peaceful lucid exploration with calm confidence.",
    dreamDetails: {
      title: "Glass Bridge at Dawn",
      timeWokeUp: "06:45",
      sleepQuality: "excellent",
      dreamCategory: "lucid",
      keyEmotions: ["calm", "wonder"],
      symbols: "glass bridge, pine valley",
      peopleOrAnimals: "owl",
      places: "alpine ridge",
      meaningReflection: "Trusting subtle forward momentum without rushing.",
      lucidityLevel: "fully",
      realityCheckUsed: "checked hands",
      intensity: 8,
    },
    ...overrides,
  };
}

describe("pdfExport", () => {
  it("builds deterministic filenames and sanitizes non-WinAnsi characters safely", () => {
    const entry = makeSampleEntry();
    const filename = buildSingleEntryPdfFilename(entry, new Date("2026-12-14T10:00:00Z"));
    expect(filename).toMatch(/^journal-entry-dream-\d{4}-\d{2}-\d{2}-pdf-1234\.pdf$/);

    expect(sanitizePdfText("“Calm” reflection — clear mind 🌅 → forward")).toBe(
      '"Calm" reflection - clear mind  -> forward'
    );
  });

  it("builds a complete SingleEntryPdfModel including reading time speed and category structured sections", () => {
    const entry = makeSampleEntry();
    const model = buildSingleEntryPdfModel(entry, {
      readingSpeed: "slow",
      exportedAt: new Date("2026-12-14T12:00:00.000Z"),
    });

    expect(model.title).toBe("Dream: Glass Bridge at Dawn");
    expect(model.category).toBe("Dream");
    expect(model.sentimentLabel).toBe("Positive");
    expect(model.readingSpeedLabel).toBe("130 WPM");
    expect(model.moodTags).toEqual(["#lucid", "#clarity"]);
    expect(model.summary).toBe("Peaceful lucid exploration with calm confidence.");
    expect(model.detailSections).toHaveLength(1);
    expect(model.detailSections[0].title).toBe("Dream Details & Subconscious Indices");
    expect(model.detailSections[0].items?.some((i) => i.value === "8 / 10")).toBe(true);
    expect(
      model.detailSections[0].paragraphs?.some((p) => p.label === "Symbols & Motifs")
    ).toBe(true);
  });

  it("generates a valid multi-page-capable PDF binary via jsPDF for short and long structured entries", () => {
    const swotEntry = makeSampleEntry({
      id: "swot-99887766",
      category: "SWOT",
      sentiment: "neutral",
      content: Array.from(
        { length: 240 },
        (_, i) => `Strategic reflection paragraph ${i + 1}: clarifying priorities and resilient habits.`
      ).join("\n"),
      summary: "Structured annual career transition strategy.",
      dreamDetails: undefined,
      swotDetails: {
        objective: "Lead Product Architecture Transition",
        strengths: ["Deep systems fluency", "Clear communication"],
        weaknesses: ["Over-committing time"],
        opportunities: ["Cross-team mentorship"],
        threats: ["Scope creep"],
        strengthLevel: 9,
        weaknessImpact: 4,
        opportunityPotential: 8,
        threatSeverity: 5,
        reflection: "Focus on high-leverage architectural milestones.",
        actionPlan: [
          {
            id: "a1",
            problem: "Context switching",
            action: "Reserve deep focus blocks Tue/Thu",
            deadline: "2026-12-30",
            status: "in-progress",
          },
        ],
      },
    });

    const { doc, model } = createSingleEntryPdfDocument(swotEntry, {
      readingSpeed: "average",
      exportedAt: new Date("2026-12-14T12:00:00.000Z"),
    });

    expect(model.filename).toMatch(/^journal-entry-swot-\d{4}-\d{2}-\d{2}-swot-998\.pdf$/);
    expect(doc.getNumberOfPages()).toBeGreaterThanOrEqual(2);

    const bytes = doc.output("arraybuffer");
    const header = new TextDecoder().decode(new Uint8Array(bytes.slice(0, 5)));
    expect(header).toBe("%PDF-");
    expect(bytes.byteLength).toBeGreaterThan(2000);
  });

  it("normalizes custom PDF style options and builds batch filenames safely", () => {
    expect(normalizePdfStyleOptions(undefined)).toEqual(DEFAULT_PDF_STYLE_OPTIONS);

    const custom = normalizePdfStyleOptions({
      theme: "botanical",
      fontFamily: "mono",
      fontSize: "large",
      accentColor: "indigo",
      pageFormat: "a4",
      marginSize: "wide",
      includeSummary: false,
      includeTags: false,
      includeStructuredDetails: true,
      includeMetadata: false,
      pageBreakPerEntry: false,
      documentTitle: "  Winter Reflections 🌅  ",
    });

    expect(custom).toEqual({
      theme: "botanical",
      fontFamily: "mono",
      fontSize: "large",
      accentColor: "indigo",
      pageFormat: "a4",
      marginSize: "wide",
      includeSummary: false,
      includeTags: false,
      includeStructuredDetails: true,
      includeMetadata: false,
      pageBreakPerEntry: false,
      documentTitle: "Winter Reflections",
    });

    const invalidFallback = normalizePdfStyleOptions({
      theme: "neon" as unknown as "editorial",
      fontFamily: "comic" as unknown as "serif",
      documentTitle: "   ",
    });
    expect(invalidFallback.theme).toBe("editorial");
    expect(invalidFallback.fontFamily).toBe("serif");
    expect(invalidFallback.documentTitle).toBe(DEFAULT_PDF_STYLE_OPTIONS.documentTitle);

    expect(
      buildBatchPdfFilename("Winter Reflections", new Date(2026, 11, 16, 12, 0, 0))
    ).toBe("winter-reflections-2026-12-16.pdf");
  });

  it("generates styled single-entry and multi-entry collection PDFs honoring pageFormat, breaks, and section toggles", () => {
    const e1 = makeSampleEntry({ id: "entry-a", category: "Dream" });
    const e2 = makeSampleEntry({
      id: "entry-b",
      category: "Gratitude",
      sentiment: "neutral",
      dreamDetails: undefined,
      gratitudeDetails: {
        gratefulFor: "Morning sunlight and steady focus",
        smallWin: "Completed architecture notes before noon",
        improvementGoal: "Protect afternoon deep work time",
      },
    });

    const singleCustom = createSingleEntryPdfDocument(e1, {
      readingSpeed: "fast",
      style: {
        theme: "monochrome",
        fontFamily: "sans",
        fontSize: "compact",
        pageFormat: "a4",
        marginSize: "narrow",
        includeSummary: false,
        includeTags: false,
        includeStructuredDetails: false,
      },
    });
    expect(singleCustom.appliedStyle.pageFormat).toBe("a4");
    expect(singleCustom.doc.internal.pageSize.getWidth()).toBeCloseTo(595.28, 0);

    const pagedBatch = createJournalEntriesPdfDocument([e1, e2], {
      exportedAt: new Date(2026, 11, 16, 12, 0, 0),
      style: {
        theme: "botanical",
        fontFamily: "serif",
        pageBreakPerEntry: true,
        documentTitle: "Quiet Mind Archive",
      },
    });
    expect(pagedBatch.filename).toBe("quiet-mind-archive-2026-12-16.pdf");
    expect(pagedBatch.exportedCount).toBe(2);
    expect(pagedBatch.doc.getNumberOfPages()).toBeGreaterThanOrEqual(2);

    const continuousBatch = createJournalEntriesPdfDocument([e1, e2], {
      style: {
        theme: "minimal",
        pageBreakPerEntry: false,
      },
    });
    expect(continuousBatch.doc.getNumberOfPages()).toBeGreaterThanOrEqual(1);
    const bytes = continuousBatch.doc.output("arraybuffer");
    expect(new TextDecoder().decode(new Uint8Array(bytes.slice(0, 5)))).toBe("%PDF-");

    const emptyBatch = createJournalEntriesPdfDocument([]);
    expect(emptyBatch.exportedCount).toBe(0);
    expect(emptyBatch.doc.getNumberOfPages()).toBe(1);
  });

  it("filters journal entries to the last 30 calendar days inclusively and skips invalid dates", () => {
    const ref = new Date(2026, 11, 19, 15, 0, 0); // Dec 19, 2026 local
    const today = makeSampleEntry({
      id: "today",
      timestamp: new Date(2026, 11, 19, 9, 30, 0).toISOString(),
    });
    const boundaryIn = makeSampleEntry({
      id: "day-30-in",
      timestamp: new Date(2026, 10, 20, 0, 5, 0).toISOString(), // 29 days prior = inclusive 30th day
    });
    const boundaryOut = makeSampleEntry({
      id: "day-31-out",
      timestamp: new Date(2026, 10, 19, 23, 59, 0).toISOString(), // 30 days prior = outside 30-day window
    });
    const futureOut = makeSampleEntry({
      id: "future",
      timestamp: new Date(2026, 11, 21, 10, 0, 0).toISOString(),
    });
    const invalid = makeSampleEntry({
      id: "invalid",
      timestamp: "not-a-date",
    });

    const selected = filterEntriesLastNDays(
      [today, boundaryIn, boundaryOut, futureOut, invalid],
      30,
      ref
    );
    expect(selected.map((e) => e.id)).toEqual(["today", "day-30-in"]);
  });
});
