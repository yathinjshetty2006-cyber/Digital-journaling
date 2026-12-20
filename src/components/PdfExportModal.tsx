import { useEffect, useMemo, useState } from "react";
import {
  Check,
  FileDown,
  FileText,
  Palette,
  RotateCcw,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { JournalEntry, ReadingSpeed } from "../types";
import {
  DEFAULT_PDF_STYLE_OPTIONS,
  PdfAccentColorOption,
  PdfFontFamily,
  PdfFontSizePreset,
  PdfMarginPreset,
  PdfPageFormat,
  PdfStyleOptions,
  PdfThemePreset,
  buildSingleEntryPdfModel,
  downloadJournalEntriesPdf,
  downloadSingleEntryPdf,
  filterEntriesLastNDays,
  readPersistedPdfStyleOptions,
  writePersistedPdfStyleOptions,
} from "../pdfExport";
import { cn } from "../utils";

interface PdfExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  entries: JournalEntry[];
  filteredEntries?: JournalEntry[];
  singleEntry?: JournalEntry | null;
  readingSpeed?: ReadingSpeed;
  onOpenDesignStudio?: (entry?: JournalEntry | null) => void;
}

const THEME_OPTIONS: Array<{
  id: PdfThemePreset;
  label: string;
  desc: string;
}> = [
  { id: "editorial", label: "Editorial", desc: "Crisp white & ink" },
  { id: "minimal", label: "Minimal", desc: "Clean hairline slate" },
  { id: "botanical", label: "Botanical", desc: "Warm ivory & sage" },
  { id: "monochrome", label: "Monochrome", desc: "Print grayscale" },
];

const FONT_OPTIONS: Array<{ id: PdfFontFamily; label: string; sample: string }> = [
  { id: "serif", label: "Serif", sample: "Aa" },
  { id: "sans", label: "Sans", sample: "Aa" },
  { id: "mono", label: "Mono", sample: "Aa" },
];

const SIZE_OPTIONS: Array<{ id: PdfFontSizePreset; label: string }> = [
  { id: "compact", label: "Compact" },
  { id: "standard", label: "Standard" },
  { id: "large", label: "Large" },
];

const FORMAT_OPTIONS: Array<{ id: PdfPageFormat; label: string }> = [
  { id: "letter", label: "US Letter" },
  { id: "a4", label: "A4" },
];

const MARGIN_OPTIONS: Array<{ id: PdfMarginPreset; label: string }> = [
  { id: "narrow", label: "Narrow" },
  { id: "standard", label: "Standard" },
  { id: "wide", label: "Wide" },
];

const ACCENT_OPTIONS: Array<{
  id: PdfAccentColorOption;
  label: string;
  swatchClass: string;
}> = [
  { id: "sentiment", label: "Sentiment", swatchClass: "bg-emerald-500" },
  { id: "emerald", label: "Emerald", swatchClass: "bg-emerald-600" },
  { id: "indigo", label: "Indigo", swatchClass: "bg-indigo-600" },
  { id: "amber", label: "Amber", swatchClass: "bg-amber-600" },
  { id: "slate", label: "Slate", swatchClass: "bg-slate-700" },
];

export default function PdfExportModal({
  isOpen,
  onClose,
  entries,
  filteredEntries,
  singleEntry = null,
  readingSpeed = "average",
  onOpenDesignStudio,
}: PdfExportModalProps) {
  const [style, setStyle] = useState<PdfStyleOptions>(() =>
    readPersistedPdfStyleOptions()
  );
  const [exportScope, setExportScope] = useState<"filtered" | "last30" | "all">("all");
  const [exportSuccess, setExportSuccess] = useState<string | null>(null);

  const hasDistinctFilteredSubset =
    !singleEntry &&
    Array.isArray(filteredEntries) &&
    filteredEntries.length !== entries.length;

  const last30Entries = useMemo(
    () => filterEntriesLastNDays(entries, 30),
    [entries]
  );

  useEffect(() => {
    if (!isOpen) return;
    setStyle(readPersistedPdfStyleOptions());
    setExportSuccess(null);
    if (
      !singleEntry &&
      Array.isArray(filteredEntries) &&
      filteredEntries.length > 0 &&
      filteredEntries.length !== entries.length
    ) {
      setExportScope("filtered");
    } else {
      setExportScope("all");
    }
  }, [isOpen, singleEntry, filteredEntries, entries.length]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  const targetEntries = useMemo(() => {
    if (singleEntry) return [singleEntry];
    if (exportScope === "last30") {
      return last30Entries;
    }
    if (hasDistinctFilteredSubset && exportScope === "filtered" && filteredEntries) {
      return filteredEntries;
    }
    return entries;
  }, [singleEntry, hasDistinctFilteredSubset, exportScope, filteredEntries, last30Entries, entries]);

  const previewEntry = targetEntries[0] ?? entries[0] ?? null;
  const previewModel = useMemo(
    () =>
      previewEntry
        ? buildSingleEntryPdfModel(previewEntry, { readingSpeed })
        : null,
    [previewEntry, readingSpeed]
  );

  if (!isOpen) return null;

  const updateStyle = (patch: Partial<PdfStyleOptions>) => {
    setStyle((prev) => writePersistedPdfStyleOptions({ ...prev, ...patch }));
  };

  const handleResetDefaults = () => {
    setStyle(writePersistedPdfStyleOptions(DEFAULT_PDF_STYLE_OPTIONS));
  };

  const handleExportPdf = () => {
    if (targetEntries.length === 0) return;

    if (singleEntry) {
      const { filename, pageCount } = downloadSingleEntryPdf(singleEntry, {
        readingSpeed,
        style,
      });
      setExportSuccess(
        `Saved ${filename} (${pageCount} ${pageCount === 1 ? "page" : "pages"})`
      );
    } else {
      const { filename, pageCount, exportedCount } = downloadJournalEntriesPdf(
        targetEntries,
        { readingSpeed, style }
      );
      setExportSuccess(
        `Saved ${filename} (${exportedCount} ${
          exportedCount === 1 ? "entry" : "entries"
        } · ${pageCount} ${pageCount === 1 ? "page" : "pages"})`
      );
    }
  };

  const previewPaperTheme = {
    editorial: {
      bg: "#FFFFFF",
      surface: "#F8FAFC",
      border: "#CBD5E1",
      ink: "#0F172A",
      muted: "#64748B",
    },
    minimal: {
      bg: "#FFFFFF",
      surface: "#FAFAFA",
      border: "#E4E4E7",
      ink: "#18181B",
      muted: "#71717A",
    },
    botanical: {
      bg: "#FCFCF9",
      surface: "#F2F7F4",
      border: "#BBD6C7",
      ink: "#14281F",
      muted: "#587467",
    },
    monochrome: {
      bg: "#FFFFFF",
      surface: "#F5F5F5",
      border: "#B4B4B4",
      ink: "#0F0F0F",
      muted: "#5F5F5F",
    },
  }[style.theme];

  const previewAccentHex =
    style.theme === "monochrome"
      ? "#232323"
      : style.accentColor === "emerald"
        ? "#059669"
        : style.accentColor === "indigo"
          ? "#4F46E5"
          : style.accentColor === "amber"
            ? "#D97706"
            : style.accentColor === "slate"
              ? "#334155"
              : previewModel?.sentiment === "negative"
                ? "#E11D48"
                : previewModel?.sentiment === "neutral"
                  ? "#D97706"
                  : "#059669";

  const previewFontClass =
    style.fontFamily === "mono"
      ? "font-mono"
      : style.fontFamily === "sans"
        ? "font-sans"
        : "font-serif";

  const previewPaddingClass =
    style.marginSize === "narrow"
      ? "p-4"
      : style.marginSize === "wide"
        ? "p-7"
        : "p-5";

  const previewBodyTextClass =
    style.fontSize === "compact"
      ? "text-[11px] leading-relaxed"
      : style.fontSize === "large"
        ? "text-[13px] leading-relaxed"
        : "text-xs leading-relaxed";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/60 backdrop-blur-xs"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="pdf-export-modal-title"
        data-testid="pdf-export-modal"
        className="w-full max-w-4xl max-h-[92vh] bg-white dark:bg-[#0E1017] border border-neutral-200 dark:border-neutral-800 rounded-3xl shadow-2xl flex flex-col overflow-hidden text-left"
      >
        {/* Header */}
        <div className="shrink-0 flex items-center justify-between gap-4 px-5 sm:px-6 py-4 border-b border-neutral-200/80 dark:border-neutral-800">
          <div className="flex items-center gap-3 min-w-0">
            <div
              data-preserve-sentiment="true"
              className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200/70 dark:border-indigo-900/60 flex items-center justify-center text-indigo-600 dark:text-indigo-400 shrink-0"
              aria-hidden="true"
            >
              <FileText className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2
                id="pdf-export-modal-title"
                className="text-base font-semibold text-neutral-900 dark:text-neutral-100 tracking-tight truncate"
              >
                {singleEntry ? "Customize Entry PDF Export" : "Export Styled PDF Document"}
              </h2>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 truncate">
                Choose paper theme, typography, page margins, and included reflection sections.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleResetDefaults}
              data-testid="pdf-style-reset"
              className="h-9 px-3 rounded-xl border border-neutral-200 dark:border-neutral-800 text-xs font-medium text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-900 inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Reset Style</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close PDF export modal"
              className="w-9 h-9 rounded-xl flex items-center justify-center text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-900 transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Column: Styling Controls */}
            <div className="lg:col-span-7 space-y-5">
              {/* Entry Scope / Date Range Preset Switcher (for multi-entry exports) */}
              {!singleEntry && (
                <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-neutral-100 dark:border-neutral-800">
                  <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-200">
                    Entries to Include
                  </span>
                  <div
                    role="group"
                    aria-label="Select entries to export"
                    className="inline-flex flex-wrap items-center p-1 rounded-xl bg-neutral-100 dark:bg-neutral-900 border border-neutral-200/70 dark:border-neutral-800 gap-0.5"
                  >
                    {hasDistinctFilteredSubset && filteredEntries && (
                      <button
                        type="button"
                        data-testid="pdf-scope-filtered"
                        aria-pressed={exportScope === "filtered"}
                        onClick={() => {
                          setExportScope("filtered");
                          setExportSuccess(null);
                        }}
                        className={cn(
                          "px-3 py-1.5 rounded-lg text-xs font-medium font-mono tabular-nums transition-colors cursor-pointer whitespace-nowrap shrink-0",
                          exportScope === "filtered"
                            ? "bg-white dark:bg-[#0E1017] text-neutral-900 dark:text-neutral-100 shadow-2xs"
                            : "text-neutral-500 dark:text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-200"
                        )}
                      >
                        Filtered ({filteredEntries.length})
                      </button>
                    )}
                    <button
                      type="button"
                      data-testid="pdf-scope-last30"
                      aria-pressed={exportScope === "last30"}
                      onClick={() => {
                        setExportScope("last30");
                        setExportSuccess(null);
                      }}
                      className={cn(
                        "px-3 py-1.5 rounded-lg text-xs font-medium font-mono tabular-nums transition-colors cursor-pointer whitespace-nowrap shrink-0",
                        exportScope === "last30"
                          ? "bg-white dark:bg-[#0E1017] text-neutral-900 dark:text-neutral-100 shadow-2xs"
                          : "text-neutral-500 dark:text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-200"
                      )}
                    >
                      Last 30 Days ({last30Entries.length})
                    </button>
                    <button
                      type="button"
                      data-testid="pdf-scope-all"
                      aria-pressed={exportScope === "all"}
                      onClick={() => {
                        setExportScope("all");
                        setExportSuccess(null);
                      }}
                      className={cn(
                        "px-3 py-1.5 rounded-lg text-xs font-medium font-mono tabular-nums transition-colors cursor-pointer whitespace-nowrap shrink-0",
                        exportScope === "all"
                          ? "bg-white dark:bg-[#0E1017] text-neutral-900 dark:text-neutral-100 shadow-2xs"
                          : "text-neutral-500 dark:text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-200"
                      )}
                    >
                      All ({entries.length})
                    </button>
                  </div>
                </div>
              )}

              {/* Custom Document Title for Collection Exports */}
              {!singleEntry && (
                <div className="space-y-1.5">
                  <label
                    htmlFor="pdf-document-title-input"
                    className="text-xs font-semibold text-neutral-800 dark:text-neutral-200 block"
                  >
                    Document Title
                  </label>
                  <input
                    id="pdf-document-title-input"
                    data-testid="pdf-document-title-input"
                    type="text"
                    maxLength={80}
                    value={style.documentTitle}
                    onChange={(e) => updateStyle({ documentTitle: e.target.value })}
                    placeholder="Journal Reflections Archive"
                    className="w-full h-10 px-3 rounded-xl bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-xs text-neutral-900 dark:text-neutral-100 focus:outline-none focus:border-emerald-500/50 focus:ring-2 focus:ring-emerald-500/15"
                  />
                </div>
              )}

              {/* Paper Theme Preset */}
              <div className="space-y-2">
                <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-200 block">
                  Paper Theme
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {THEME_OPTIONS.map((opt) => {
                    const active = style.theme === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        data-testid={`pdf-theme-${opt.id}`}
                        aria-pressed={active}
                        onClick={() => updateStyle({ theme: opt.id })}
                        className={cn(
                          "px-3 py-2.5 rounded-xl border text-left transition-colors cursor-pointer",
                          active
                            ? "bg-emerald-50/80 dark:bg-emerald-950/30 border-emerald-500 text-emerald-900 dark:text-emerald-100"
                            : "bg-neutral-50/70 dark:bg-neutral-900/70 border-neutral-200/80 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300 hover:border-neutral-300 dark:hover:border-neutral-700"
                        )}
                      >
                        <div className="text-xs font-semibold">{opt.label}</div>
                        <div className="text-[10px] text-neutral-500 dark:text-neutral-400 truncate mt-0.5">
                          {opt.desc}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Typography & Font Size */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-200 block">
                    Font Family
                  </span>
                  <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-neutral-100 dark:bg-neutral-900 border border-neutral-200/70 dark:border-neutral-800">
                    {FONT_OPTIONS.map((font) => {
                      const active = style.fontFamily === font.id;
                      return (
                        <button
                          key={font.id}
                          type="button"
                          data-testid={`pdf-font-${font.id}`}
                          aria-pressed={active}
                          onClick={() => updateStyle({ fontFamily: font.id })}
                          className={cn(
                            "py-1.5 px-2 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap",
                            active
                              ? "bg-white dark:bg-[#0E1017] text-neutral-900 dark:text-neutral-100 shadow-2xs"
                              : "text-neutral-500 dark:text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-200"
                          )}
                        >
                          {font.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2">
                  <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-200 block">
                    Font Size
                  </span>
                  <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-neutral-100 dark:bg-neutral-900 border border-neutral-200/70 dark:border-neutral-800">
                    {SIZE_OPTIONS.map((sz) => {
                      const active = style.fontSize === sz.id;
                      return (
                        <button
                          key={sz.id}
                          type="button"
                          data-testid={`pdf-size-${sz.id}`}
                          aria-pressed={active}
                          onClick={() => updateStyle({ fontSize: sz.id })}
                          className={cn(
                            "py-1.5 px-2 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap",
                            active
                              ? "bg-white dark:bg-[#0E1017] text-neutral-900 dark:text-neutral-100 shadow-2xs"
                              : "text-neutral-500 dark:text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-200"
                          )}
                        >
                          {sz.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Page Format & Margins */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-200 block">
                    Paper Size
                  </span>
                  <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-neutral-100 dark:bg-neutral-900 border border-neutral-200/70 dark:border-neutral-800">
                    {FORMAT_OPTIONS.map((fmt) => {
                      const active = style.pageFormat === fmt.id;
                      return (
                        <button
                          key={fmt.id}
                          type="button"
                          data-testid={`pdf-format-${fmt.id}`}
                          aria-pressed={active}
                          onClick={() => updateStyle({ pageFormat: fmt.id })}
                          className={cn(
                            "py-1.5 px-2 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap",
                            active
                              ? "bg-white dark:bg-[#0E1017] text-neutral-900 dark:text-neutral-100 shadow-2xs"
                              : "text-neutral-500 dark:text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-200"
                          )}
                        >
                          {fmt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2">
                  <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-200 block">
                    Page Margins
                  </span>
                  <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-neutral-100 dark:bg-neutral-900 border border-neutral-200/70 dark:border-neutral-800">
                    {MARGIN_OPTIONS.map((mg) => {
                      const active = style.marginSize === mg.id;
                      return (
                        <button
                          key={mg.id}
                          type="button"
                          data-testid={`pdf-margin-${mg.id}`}
                          aria-pressed={active}
                          onClick={() => updateStyle({ marginSize: mg.id })}
                          className={cn(
                            "py-1.5 px-2 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap",
                            active
                              ? "bg-white dark:bg-[#0E1017] text-neutral-900 dark:text-neutral-100 shadow-2xs"
                              : "text-neutral-500 dark:text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-200"
                          )}
                        >
                          {mg.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Accent Color */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-200">
                    Accent Color
                  </span>
                  {style.theme === "monochrome" && (
                    <span className="text-[11px] text-neutral-400 dark:text-neutral-500">
                      Monochrome theme uses grayscale ink
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {ACCENT_OPTIONS.map((opt) => {
                    const active = style.accentColor === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        data-testid={`pdf-accent-${opt.id}`}
                        aria-pressed={active}
                        disabled={style.theme === "monochrome"}
                        onClick={() => updateStyle({ accentColor: opt.id })}
                        className={cn(
                          "h-8 px-2.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-45 disabled:cursor-not-allowed",
                          active
                            ? "bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 border-neutral-900 dark:border-neutral-100"
                            : "bg-neutral-50 dark:bg-neutral-900 border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300 hover:border-neutral-300 dark:hover:border-neutral-700"
                        )}
                      >
                        <span
                          data-preserve-sentiment="true"
                          className={cn("w-2.5 h-2.5 rounded-full shrink-0", opt.swatchClass)}
                          aria-hidden="true"
                        />
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Included Sections */}
              <div className="pt-3 border-t border-neutral-100 dark:border-neutral-800 space-y-2.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-neutral-800 dark:text-neutral-200">
                  <SlidersHorizontal className="w-3.5 h-3.5 text-neutral-400" aria-hidden="true" />
                  <span>Included Sections</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {[
                    {
                      key: "includeSummary" as const,
                      label: "AI Summary box",
                    },
                    {
                      key: "includeTags" as const,
                      label: "Mood tags",
                    },
                    {
                      key: "includeStructuredDetails" as const,
                      label: "Module details & tables",
                    },
                    {
                      key: "includeMetadata" as const,
                      label: "Date & reading speed stats",
                    },
                    ...(!singleEntry
                      ? [
                          {
                            key: "pageBreakPerEntry" as const,
                            label: "New page per entry",
                          },
                        ]
                      : []),
                  ].map((item) => (
                    <label
                      key={item.key}
                      className="flex items-center gap-2.5 px-3 py-2 rounded-xl border border-neutral-200/70 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-900/50 text-xs text-neutral-700 dark:text-neutral-200 cursor-pointer select-none"
                    >
                      <input
                        type="checkbox"
                        checked={Boolean(style[item.key])}
                        onChange={(e) =>
                          updateStyle({ [item.key]: e.target.checked })
                        }
                        className="rounded border-neutral-300 text-emerald-600 focus:ring-emerald-500/30"
                      />
                      <span>{item.label}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>

            {/* Right Column: Live Paper Preview */}
            <div className="lg:col-span-5 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-neutral-700 dark:text-neutral-300">
                  Live Page Preview
                </span>
                <span className="font-mono tabular-nums text-[11px] text-neutral-400 dark:text-neutral-500">
                  {style.pageFormat.toUpperCase()} · {style.marginSize}
                </span>
              </div>

              <div
                data-testid="pdf-live-preview"
                data-preserve-sentiment="true"
                style={{
                  backgroundColor: previewPaperTheme.bg,
                  borderColor: previewPaperTheme.border,
                  color: previewPaperTheme.ink,
                }}
                className={cn(
                  "rounded-2xl border shadow-sm overflow-hidden transition-colors",
                  previewFontClass
                )}
              >
                <div
                  style={{ backgroundColor: previewAccentHex }}
                  className={style.theme === "minimal" ? "h-1" : "h-1.5"}
                />
                <div className={cn("space-y-3", previewPaddingClass)}>
                  {!singleEntry && (
                    <div
                      style={{ borderColor: previewPaperTheme.border }}
                      className="pb-2 border-b"
                    >
                      <div
                        style={{ color: previewAccentHex }}
                        className="text-[9px] font-sans font-bold tracking-wider uppercase"
                      >
                        Journal Collection
                      </div>
                      <div className="text-sm font-bold leading-snug truncate">
                        {style.documentTitle || "Journal Reflections Archive"}
                      </div>
                    </div>
                  )}

                  {previewModel && targetEntries.length > 0 ? (
                    <div className="space-y-2.5">
                      <div>
                        <div
                          style={{ color: previewAccentHex }}
                          className="text-[9px] font-sans font-bold tracking-wider uppercase"
                        >
                          {previewModel.category}
                          {style.includeMetadata && ` · ${previewModel.sentimentLabel}`}
                        </div>
                        {style.includeMetadata && (
                          <div
                            style={{ color: previewPaperTheme.muted }}
                            className="text-[10px] font-sans mt-0.5 truncate"
                          >
                            {previewModel.formattedDate} · {previewModel.readingTimeLabel}
                          </div>
                        )}
                        <div className="text-sm font-bold mt-1 leading-snug">
                          {previewModel.title}
                        </div>
                        {style.includeTags && previewModel.moodTags.length > 0 && (
                          <div
                            style={{ color: previewPaperTheme.muted }}
                            className="text-[10px] font-mono mt-1 truncate"
                          >
                            {previewModel.moodTags.join("  ")}
                          </div>
                        )}
                      </div>

                      {style.includeSummary && previewModel.summary && (
                        <div
                          style={{
                            backgroundColor: previewPaperTheme.surface,
                            borderColor: previewPaperTheme.border,
                          }}
                          className="p-2.5 rounded-lg border"
                        >
                          <div
                            style={{ color: previewPaperTheme.muted }}
                            className="text-[8px] font-sans font-bold uppercase tracking-wider"
                          >
                            Summary
                          </div>
                          <p className="text-[11px] italic mt-0.5 line-clamp-2">
                            “{previewModel.summary}”
                          </p>
                        </div>
                      )}

                      <div className="space-y-1">
                        <div
                          style={{ color: previewPaperTheme.muted }}
                          className="text-[8px] font-sans font-bold uppercase tracking-wider"
                        >
                          Reflection Content
                        </div>
                        <p className={cn("line-clamp-4", previewBodyTextClass)}>
                          {previewModel.content ||
                            "Structured category reflection details appear here."}
                        </p>
                      </div>

                      {style.includeStructuredDetails &&
                        previewModel.detailSections.length > 0 && (
                          <div
                            style={{ borderColor: previewPaperTheme.border }}
                            className="pt-2 border-t text-[10px]"
                          >
                            <span
                              style={{ color: previewPaperTheme.muted }}
                              className="font-sans font-semibold uppercase tracking-wider"
                            >
                              + {previewModel.detailSections[0].title}
                            </span>
                          </div>
                        )}
                    </div>
                  ) : (
                    <div
                      style={{ color: previewPaperTheme.muted }}
                      className="py-8 text-center text-xs font-sans"
                    >
                      {exportScope === "last30" && entries.length > 0
                        ? "No journal entries found in the last 30 days. Select All to export your archive."
                        : "Add a journal entry to preview formatted PDF pages."}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="shrink-0 px-5 sm:px-6 py-4 bg-neutral-50/80 dark:bg-neutral-900/60 border-t border-neutral-200/80 dark:border-neutral-800 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-neutral-500 dark:text-neutral-400 font-mono tabular-nums min-w-0">
            {exportSuccess ? (
              <span
                data-testid="pdf-export-success"
                data-preserve-sentiment="true"
                className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-sans font-medium"
              >
                <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">{exportSuccess}</span>
              </span>
            ) : (
              <span>
                Ready: {targetEntries.length}{" "}
                {targetEntries.length === 1 ? "entry" : "entries"}
                {!singleEntry && exportScope === "last30" ? " (last 30 days)" : ""} ·{" "}
                {style.pageFormat.toUpperCase()} · {style.theme}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {onOpenDesignStudio && (
              <button
                type="button"
                data-testid="pdf-modal-export-design-button"
                onClick={() => onOpenDesignStudio(singleEntry || targetEntries[0] || entries[0] || null)}
                className="h-9 px-3.5 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100/70 dark:hover:bg-emerald-900/40 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Palette className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Export Design</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="h-9 px-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0E1017] text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-900 text-xs font-medium transition-colors cursor-pointer"
            >
              Close
            </button>
            <button
              type="button"
              onClick={handleExportPdf}
              disabled={targetEntries.length === 0}
              data-testid="pdf-export-confirm-button"
              className="h-9 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-45 disabled:cursor-not-allowed text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <FileDown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>
                {singleEntry
                  ? "Download Styled PDF"
                  : `Export ${targetEntries.length} to PDF`}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
