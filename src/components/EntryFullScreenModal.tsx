import { useEffect, useState, useCallback, useRef } from "react";
import { JournalEntry, ReadingSpeed } from "../types";
import { normalizeTag } from "../entrySearch";
import {
  calculateScrollProgressPercent,
  estimateEntryReadingTime,
  formatRelativeTimestamp,
} from "../utils";
import {
  Bookmark,
  Calendar,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CircleDot,
  Clock,
  Copy,
  ExternalLink,
  FileDown,
  Minus,
  Palette,
  Printer,
  SlidersHorizontal,
  Sparkles,
  Star,
  Trash2,
  TrendingDown,
  TrendingUp,
  X,
} from "lucide-react";
import { downloadSingleEntryPdf, readPersistedPdfStyleOptions } from "../pdfExport";

interface EntryFullScreenModalProps {
  entry: JournalEntry | null;
  onClose: () => void;
  onDelete: (id: string) => void;
  onDuplicate: (entry: JournalEntry) => void;
  onToggleFavorite?: (id: string) => void;
  onToggleReadLater?: (id: string) => void;
  onToggleReadStatus?: (id: string) => void;
  onPrint?: (entry: JournalEntry) => void;
  onPrevious?: () => void;
  onNext?: () => void;
  hasPrevious?: boolean;
  hasNext?: boolean;
  currentIndex?: number;
  totalCount?: number;
  nowMs?: number;
  selectedTags?: string[];
  onToggleTag?: (tag: string) => void;
  readingProgress?: number;
  onReadingProgressChange?: (entryId: string, progressPercent: number) => void;
  readingSpeed?: ReadingSpeed;
  onCustomizePdf?: (entry: JournalEntry) => void;
  onExportDesign?: (entry: JournalEntry) => void;
}

function buildEntryTitle(entry: JournalEntry): string {
  if (entry.category === "Dream") {
    return entry.dreamDetails?.title
      ? `Dream: ${entry.dreamDetails.title}`
      : "Dream Reflection";
  }
  if (entry.category === "SWOT") {
    return entry.swotDetails?.objective
      ? `Strategic SWOT: ${entry.swotDetails.objective}`
      : "Strategic SWOT Analysis";
  }
  if (entry.category === "Decision") {
    return entry.decisionDetails?.decisionTitle
      ? `Decision: ${entry.decisionDetails.decisionTitle}`
      : "Weighted Decision Matrix";
  }
  if (entry.category === "Calling") {
    return "Present vs Past Calling Analysis";
  }
  if (entry.category === "Habit") {
    return entry.habitDetails?.habitName
      ? `Habit Loop: ${entry.habitDetails.habitName}`
      : "Habit Loop & Trigger Map";
  }
  return "Gratitude Reflection Log";
}

function buildMarkdownExport(entry: JournalEntry, formattedDate: string): string {
  const title = buildEntryTitle(entry);
  let text = `# ${title} (${entry.category}) — ${formattedDate}\n\n`;
  text += `**Sentiment**: ${entry.sentiment.toUpperCase()}\n`;
  if (entry.moodTags?.length) {
    text += `**Tags**: ${entry.moodTags.join(", ")}\n`;
  }
  if (entry.summary) {
    text += `**AI Summary**: ${entry.summary}\n`;
  }
  text += `\n## Journal Narrative\n${entry.content || "(No additional narrative provided)"}\n\n`;

  if (entry.category === "Dream" && entry.dreamDetails) {
    const d = entry.dreamDetails;
    text += `## Dream Details\n`;
    text += `* **Sleep Quality**: ${d.sleepQuality} · **Time Woke**: ${d.timeWokeUp || "N/A"}\n`;
    text += `* **Nature**: ${d.dreamCategory} · **Lucidity**: ${d.lucidityLevel} · **Intensity**: ${d.intensity}/10\n`;
    if (d.keyEmotions?.length) text += `* **Key Emotions**: ${d.keyEmotions.join(", ")}\n`;
    if (d.otherEmotion) text += `* **Other Emotions**: ${d.otherEmotion}\n`;
    if (d.symbols) text += `* **Symbols**: ${d.symbols}\n`;
    if (d.peopleOrAnimals) text += `* **People / Animals**: ${d.peopleOrAnimals}\n`;
    if (d.places) text += `* **Places**: ${d.places}\n`;
    if (d.meaningReflection) text += `* **Meaning Reflection**: ${d.meaningReflection}\n`;
    if (d.realityCheckUsed) text += `* **Reality Check Anchor**: ${d.realityCheckUsed}\n`;
  } else if (entry.category === "Gratitude" && entry.gratitudeDetails) {
    const g = entry.gratitudeDetails;
    text += `## Gratitude Reflection\n`;
    if (g.gratefulFor) text += `* **Grateful For**: ${g.gratefulFor}\n`;
    if (g.smallWin) text += `* **Small Win**: ${g.smallWin}\n`;
    if (g.improvementGoal) text += `* **Growth Focus**: ${g.improvementGoal}\n`;
  } else if (entry.category === "SWOT" && entry.swotDetails) {
    const sw = entry.swotDetails;
    text += `## SWOT Details\n`;
    text += `* **Objective**: ${sw.objective}\n`;
    text += `* **Strengths**: ${sw.strengths?.filter(Boolean).join(", ") || "None"}\n`;
    text += `* **Weaknesses**: ${sw.weaknesses?.filter(Boolean).join(", ") || "None"}\n`;
    text += `* **Opportunities**: ${sw.opportunities?.filter(Boolean).join(", ") || "None"}\n`;
    text += `* **Threats**: ${sw.threats?.filter(Boolean).join(", ") || "None"}\n`;
    text += `* **Scores**: Strength ${sw.strengthLevel}/10, Weakness Impact ${sw.weaknessImpact}/10, Opportunity ${sw.opportunityPotential}/10, Threat ${sw.threatSeverity}/10\n`;
    if (sw.reflection) text += `* **Strategic Reflection**: ${sw.reflection}\n`;
  } else if (entry.category === "Calling" && entry.callingDetails) {
    const cd = entry.callingDetails;
    text += `## Calling & Alignment\n`;
    if (cd.purpose) text += `* **Declared Purpose**: ${cd.purpose}\n`;
    if (cd.callingSignals) text += `* **Signals Observed**: ${cd.callingSignals}\n`;
    if (cd.nextStep) text += `* **Next Alignment Step**: ${cd.nextStep}\n`;
  } else if (entry.category === "Decision" && entry.decisionDetails) {
    const dd = entry.decisionDetails;
    text += `## Decision Reflection\n`;
    if (dd.decisionTitle) text += `* **Decision**: ${dd.decisionTitle}\n`;
    if (dd.finalReflection) text += `* **Final Reflection**: ${dd.finalReflection}\n`;
  } else if (entry.category === "Habit" && entry.habitDetails) {
    const hd = entry.habitDetails;
    text += `## Habit Loop & Insights\n`;
    if (hd.habitName) text += `* **Habit**: ${hd.habitName}\n`;
    if (hd.insight) text += `* **Insight**: ${hd.insight}\n`;
  }

  return text;
}

export default function EntryFullScreenModal({
  entry,
  onClose,
  onDelete,
  onDuplicate,
  onToggleFavorite,
  onToggleReadLater,
  onToggleReadStatus,
  onPrint,
  onPrevious,
  onNext,
  hasPrevious = false,
  hasNext = false,
  currentIndex,
  totalCount,
  nowMs,
  selectedTags = [],
  onToggleTag,
  readingProgress = 0,
  onReadingProgressChange,
  readingSpeed = "average",
  onCustomizePdf,
  onExportDesign,
}: EntryFullScreenModalProps) {
  const [copiedRaw, setCopiedRaw] = useState(false);
  const [exportedPdf, setExportedPdf] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [liveScrollPercent, setLiveScrollPercent] = useState<number>(readingProgress);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  // Reset transient modal action states whenever the displayed entry changes
  useEffect(() => {
    setCopiedRaw(false);
    setExportedPdf(false);
    setConfirmDelete(false);
    setLiveScrollPercent(entry?.isRead ? 100 : readingProgress);
  }, [entry?.id]);

  // Reset scroll to top when switching entries and mark 100% if full content fits without scroll
  useEffect(() => {
    if (!entry) return;
    const container = scrollContainerRef.current;
    if (!container) return;
    container.scrollTop = 0;

    const rafId = window.requestAnimationFrame(() => {
      if (!scrollContainerRef.current) return;
      const { scrollHeight, clientHeight } = scrollContainerRef.current;
      if (scrollHeight > 0 && clientHeight > 0 && scrollHeight - clientHeight <= 2) {
        setLiveScrollPercent(100);
        onReadingProgressChange?.(entry.id, 100);
      }
    });

    return () => window.cancelAnimationFrame(rafId);
  }, [entry?.id]);

  // Lock background page scroll while modal is open
  useEffect(() => {
    if (!entry) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [entry]);

  // Keyboard navigation: Escape closes, Left/Right arrows move between entries
  useEffect(() => {
    if (!entry) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }

      const activeTag = document.activeElement?.tagName;
      if (activeTag === "INPUT" || activeTag === "TEXTAREA" || activeTag === "SELECT") {
        return;
      }

      if (event.key === "ArrowLeft" && hasPrevious && onPrevious) {
        event.preventDefault();
        onPrevious();
      } else if (event.key === "ArrowRight" && hasNext && onNext) {
        event.preventDefault();
        onNext();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [entry, onClose, hasPrevious, hasNext, onPrevious, onNext]);

  const handleCopy = useCallback(() => {
    if (!entry) return;
    const formattedDate = new Date(entry.timestamp).toLocaleDateString("en-US", {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
    const text = buildMarkdownExport(entry, formattedDate);
    navigator.clipboard.writeText(text);
    setCopiedRaw(true);
    window.setTimeout(() => setCopiedRaw(false), 2500);
  }, [entry]);

  const handleFullContentScroll = useCallback(() => {
    if (!entry || !scrollContainerRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = scrollContainerRef.current;
    const nextPercent = calculateScrollProgressPercent(
      scrollTop,
      scrollHeight,
      clientHeight
    );
    setLiveScrollPercent(nextPercent);
    onReadingProgressChange?.(entry.id, nextPercent);
  }, [entry, onReadingProgressChange]);

  if (!entry) return null;

  const formattedDate = new Date(entry.timestamp).toLocaleDateString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  const relativeTimestamp = formatRelativeTimestamp(entry.timestamp, nowMs);
  const title = buildEntryTitle(entry);
  const readingTime = estimateEntryReadingTime(entry, readingSpeed);
  const wordCount = readingTime.wordCount;

  const normalizedSentiment = (entry.sentiment || "neutral") as
    | "positive"
    | "neutral"
    | "negative";

  const sentimentConfig =
    {
      positive: {
        label: "Positive",
        Icon: TrendingUp,
        topAccent: "bg-emerald-500",
        textClass: "text-emerald-700 dark:text-emerald-300",
        surfaceClass:
          "bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200/80 dark:border-emerald-800/60",
      },
      neutral: {
        label: "Neutral",
        Icon: Minus,
        topAccent: "bg-amber-400 dark:bg-amber-500",
        textClass: "text-amber-700 dark:text-amber-300",
        surfaceClass:
          "bg-amber-50/70 dark:bg-amber-950/25 border-amber-200/80 dark:border-amber-800/60",
      },
      negative: {
        label: "Negative",
        Icon: TrendingDown,
        topAccent: "bg-rose-500",
        textClass: "text-rose-700 dark:text-rose-300",
        surfaceClass:
          "bg-rose-50/70 dark:bg-rose-950/30 border-rose-200/80 dark:border-rose-800/60",
      },
    }[normalizedSentiment] || {
      label: "Neutral",
      Icon: Minus,
      topAccent: "bg-amber-400 dark:bg-amber-500",
      textClass: "text-amber-700 dark:text-amber-300",
      surfaceClass:
        "bg-amber-50/70 dark:bg-amber-950/25 border-amber-200/80 dark:border-amber-800/60",
    };

  const SentimentIcon = sentimentConfig.Icon;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="fullscreen-entry-title"
      data-testid="entry-fullscreen-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
      className="fixed inset-0 z-50 bg-neutral-950/70 dark:bg-black/80 backdrop-blur-md flex items-center justify-center p-0 sm:p-4 md:p-8"
    >
      <div className="relative w-full h-full sm:h-auto sm:max-h-[92vh] sm:max-w-4xl bg-[#FCFCFD] dark:bg-[#0B0D13] text-neutral-900 dark:text-neutral-100 sm:rounded-3xl border border-gray-200/80 dark:border-neutral-800/90 shadow-2xl flex flex-col overflow-hidden">
        {/* Top 1px-tall color-coded sentiment indicator bar */}
        <div
          aria-hidden="true"
          data-preserve-sentiment="true"
          className={`h-1 w-full shrink-0 ${sentimentConfig.topAccent}`}
        />

        {/* Minimalist Distraction-Free Sticky Control Bar */}
        <div className="shrink-0 flex items-center justify-between gap-4 px-5 sm:px-8 py-3.5 border-b border-gray-200/70 dark:border-neutral-800/80 bg-white/80 dark:bg-[#0E1017]/90 backdrop-blur-sm">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={onPrevious}
                disabled={!hasPrevious}
                title="Previous entry (Left Arrow)"
                aria-label="Previous journal entry"
                className="p-2 rounded-xl border border-gray-200/80 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300 hover:bg-gray-100 dark:hover:bg-neutral-800 disabled:opacity-35 disabled:pointer-events-none transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onNext}
                disabled={!hasNext}
                title="Next entry (Right Arrow)"
                aria-label="Next journal entry"
                className="p-2 rounded-xl border border-gray-200/80 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300 hover:bg-gray-100 dark:hover:bg-neutral-800 disabled:opacity-35 disabled:pointer-events-none transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {typeof currentIndex === "number" && typeof totalCount === "number" && (
              <span className="text-xs font-mono tabular-nums text-neutral-500 dark:text-neutral-400 whitespace-nowrap">
                {currentIndex + 1} / {totalCount}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {onToggleReadStatus && (
              <button
                type="button"
                data-testid="fullscreen-mark-read-button"
                data-preserve-sentiment="true"
                aria-pressed={Boolean(entry.isRead)}
                aria-label={entry.isRead ? "Mark as unread" : "Mark as read"}
                onClick={() => onToggleReadStatus(entry.id)}
                title={entry.isRead ? "Mark as unread" : "Mark as read"}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  entry.isRead
                    ? "bg-emerald-50 dark:bg-emerald-950/35 border-emerald-300 dark:border-emerald-800/70 text-emerald-700 dark:text-emerald-300 font-semibold"
                    : "bg-sky-50 dark:bg-sky-950/35 border-sky-300 dark:border-sky-800/70 text-sky-700 dark:text-sky-300 font-semibold"
                }`}
              >
                {entry.isRead ? (
                  <>
                    <CircleDot className="w-3.5 h-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">Mark as Unread</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">Mark as Read</span>
                  </>
                )}
              </button>
            )}

            {onToggleReadLater && (
              <button
                type="button"
                data-testid="fullscreen-read-later-button"
                data-preserve-sentiment="true"
                aria-pressed={Boolean(entry.readLater)}
                aria-label={entry.readLater ? "Remove from Read Later" : "Bookmark for Read Later"}
                onClick={() => onToggleReadLater(entry.id)}
                title={entry.readLater ? "Remove from Read Later" : "Bookmark for Read Later"}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  entry.readLater
                    ? "bg-indigo-50 dark:bg-indigo-950/35 border-indigo-300 dark:border-indigo-800/70 text-indigo-700 dark:text-indigo-300 font-semibold"
                    : "border-gray-200/80 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-gray-50 dark:hover:bg-neutral-900"
                }`}
              >
                <Bookmark
                  className={`w-3.5 h-3.5 ${
                    entry.readLater ? "fill-indigo-500 text-indigo-600 dark:fill-indigo-400 dark:text-indigo-400" : ""
                  }`}
                />
                <span className="hidden sm:inline">
                  {entry.readLater ? "Bookmarked" : "Read Later"}
                </span>
              </button>
            )}

            {onToggleFavorite && (
              <button
                type="button"
                data-preserve-sentiment="true"
                aria-pressed={Boolean(entry.favorite)}
                aria-label={entry.favorite ? "Unpin reflection" : "Star and pin reflection"}
                onClick={() => onToggleFavorite(entry.id)}
                title={entry.favorite ? "Unpin from favorites" : "Star & pin reflection"}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  entry.favorite
                    ? "bg-amber-50 dark:bg-amber-950/30 border-amber-300 dark:border-amber-800/70 text-amber-700 dark:text-amber-300 font-semibold"
                    : "border-gray-200/80 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300 hover:text-amber-600 dark:hover:text-amber-400 hover:bg-gray-50 dark:hover:bg-neutral-900"
                }`}
              >
                <Star
                  className={`w-3.5 h-3.5 ${
                    entry.favorite ? "fill-amber-400 text-amber-500" : ""
                  }`}
                />
                <span className="hidden sm:inline">
                  {entry.favorite ? "Pinned" : "Star"}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={handleCopy}
              title="Copy full entry as Markdown"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border border-gray-200/80 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-gray-50 dark:hover:bg-neutral-900 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {copiedRaw ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                  <span className="hidden sm:inline text-emerald-600 dark:text-emerald-400">
                    Copied
                  </span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Copy</span>
                </>
              )}
            </button>

            {onPrint && (
              <button
                type="button"
                data-testid="fullscreen-print-button"
                onClick={() => onPrint(entry)}
                title="Print this reflection entry with full details and summary"
                aria-label="Print reflection entry"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border border-gray-200/80 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-gray-50 dark:hover:bg-neutral-900 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Printer className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Print</span>
              </button>
            )}

            <button
              type="button"
              data-testid="fullscreen-export-pdf-button"
              onClick={() => {
                downloadSingleEntryPdf(entry, {
                  readingSpeed,
                  style: readPersistedPdfStyleOptions(),
                });
                setExportedPdf(true);
                window.setTimeout(() => setExportedPdf(false), 1800);
              }}
              title="Export this journal reflection as a cleanly formatted PDF document"
              aria-label="Export reflection entry as PDF"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border border-gray-200/80 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-gray-50 dark:hover:bg-neutral-900 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {exportedPdf ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                  <span className="hidden sm:inline text-emerald-600 dark:text-emerald-400">
                    PDF Saved
                  </span>
                </>
              ) : (
                <>
                  <FileDown className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Export PDF</span>
                </>
              )}
            </button>

            {onCustomizePdf && (
              <button
                type="button"
                data-testid="fullscreen-customize-pdf-button"
                onClick={() => onCustomizePdf(entry)}
                title="Customize PDF styling options for this entry"
                aria-label="Customize PDF styling options"
                className="p-2 rounded-xl border border-gray-200/80 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-gray-50 dark:hover:bg-neutral-900 transition-colors cursor-pointer shrink-0"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}

            {onExportDesign && (
              <button
                type="button"
                data-testid="fullscreen-export-design-button"
                onClick={() => onExportDesign(entry)}
                title="Open Creative Export Studio (PDF, PNG, SVG, HTML, Canva)"
                aria-label="Export designed journal page"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border border-gray-200/80 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50/70 dark:hover:bg-indigo-950/30 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Palette className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Export Design</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                onDuplicate(entry);
                onClose();
              }}
              title="Load values into workspace draft"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border border-gray-200/80 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300 hover:text-purple-600 dark:hover:text-purple-400 hover:bg-gray-50 dark:hover:bg-neutral-900 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Duplicate</span>
            </button>

            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                title="Delete entry"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border border-gray-200/80 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50/60 dark:hover:bg-rose-950/20 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Delete</span>
              </button>
            ) : (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    onDelete(entry.id);
                    onClose();
                  }}
                  className="px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  Confirm Delete
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="px-2.5 py-1.5 rounded-xl text-xs font-medium border border-gray-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300 hover:bg-gray-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  Cancel
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="Close full screen reading view"
              title="Close (Esc)"
              className="ml-1 p-2 rounded-xl bg-gray-100 dark:bg-neutral-900 text-neutral-600 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-white hover:bg-gray-200/80 dark:hover:bg-neutral-800 transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Live Scroll Reading Progress Track */}
        <div
          aria-hidden="true"
          data-preserve-sentiment="true"
          className="h-0.5 w-full shrink-0 bg-gray-100 dark:bg-neutral-900 overflow-hidden"
        >
          <div
            data-testid="fullscreen-reading-progress-bar"
            className={`h-full transition-[width] duration-150 ease-out ${
              (entry.isRead ? 100 : liveScrollPercent) >= 100
                ? "bg-emerald-500 dark:bg-emerald-400"
                : "bg-sky-500 dark:bg-sky-400"
            }`}
            style={{ width: `${entry.isRead ? 100 : liveScrollPercent}%` }}
          />
        </div>

        {/* Scrollable Editorial Reading Surface */}
        <div
          ref={scrollContainerRef}
          onScroll={handleFullContentScroll}
          data-testid="fullscreen-scroll-container"
          className="flex-1 overflow-y-auto px-6 sm:px-12 md:px-16 py-8 sm:py-10"
        >
          <article className="max-w-3xl mx-auto space-y-8 text-left">
            {/* Editorial Metadata & Headline */}
            <header className="space-y-4 border-b border-gray-200/70 dark:border-neutral-800/80 pb-6">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-neutral-500 dark:text-neutral-400">
                <span
                  data-testid="fullscreen-read-status-badge"
                  data-preserve-sentiment="true"
                  className={`inline-flex items-center gap-1 font-mono font-semibold px-2 py-0.5 rounded-md border text-[11px] ${
                    entry.isRead
                      ? "bg-emerald-50 dark:bg-emerald-950/35 border-emerald-200 dark:border-emerald-800/60 text-emerald-700 dark:text-emerald-300"
                      : "bg-sky-50 dark:bg-sky-950/45 border-sky-200 dark:border-sky-800/60 text-sky-700 dark:text-sky-300"
                  }`}
                >
                  {entry.isRead ? (
                    <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                  ) : (
                    <CircleDot className="w-3 h-3" aria-hidden="true" />
                  )}
                  <span>{entry.isRead ? "Read" : "Unread"}</span>
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-semibold text-neutral-800 dark:text-neutral-200">
                  {entry.category}
                </span>
                <span aria-hidden="true">·</span>
                <span
                  data-preserve-sentiment="true"
                  className={`inline-flex items-center gap-1 font-medium ${sentimentConfig.textClass}`}
                >
                  <SentimentIcon className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{sentimentConfig.label} Tone</span>
                </span>
                {relativeTimestamp && (
                  <>
                    <span aria-hidden="true">·</span>
                    <time
                      dateTime={entry.timestamp}
                      className="font-medium text-emerald-600 dark:text-emerald-400 tabular-nums"
                    >
                      {relativeTimestamp}
                    </time>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1.5 tabular-nums">
                  <Calendar className="w-3.5 h-3.5 opacity-70" aria-hidden="true" />
                  <span>{formattedDate}</span>
                </span>
                {wordCount > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {wordCount} {wordCount === 1 ? "word" : "words"}
                    </span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 font-mono tabular-nums whitespace-nowrap">
                  <Clock className="w-3.5 h-3.5 opacity-70" aria-hidden="true" />
                  <span>{readingTime.label}</span>
                </span>
              </div>

              <h1
                id="fullscreen-entry-title"
                className="text-2xl sm:text-3xl font-bold tracking-tight text-neutral-900 dark:text-neutral-50 leading-tight [text-wrap:balance]"
              >
                {title}
              </h1>

              {entry.moodTags && entry.moodTags.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {entry.moodTags.map((tag) => {
                    const canonical = normalizeTag(tag);
                    const isSelected = selectedTags.some(
                      (t) => normalizeTag(t) === canonical
                    );

                    if (onToggleTag) {
                      return (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => onToggleTag(canonical)}
                          title={
                            isSelected
                              ? `Remove ${canonical} filter`
                              : `Filter sidebar by ${canonical}`
                          }
                          className={`text-xs font-mono rounded-md px-2.5 py-1 border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                            isSelected
                              ? "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300 font-semibold"
                              : "bg-gray-50 dark:bg-neutral-900 border-gray-200/80 dark:border-neutral-800 text-neutral-600 dark:text-neutral-400 hover:border-emerald-300 dark:hover:border-emerald-800 hover:text-emerald-700 dark:hover:text-emerald-300"
                          }`}
                        >
                          {canonical}
                        </button>
                      );
                    }

                    return (
                      <span
                        key={tag}
                        className="text-xs font-mono text-neutral-500 dark:text-neutral-400"
                      >
                        {canonical}
                      </span>
                    );
                  })}
                </div>
              )}
            </header>

            {/* AI-Generated Summary Callout */}
            {entry.summary && (
              <section
                aria-label="AI-generated summary"
                className={`rounded-2xl border p-5 sm:p-6 space-y-2 ${sentimentConfig.surfaceClass}`}
              >
                <div className="flex items-center gap-2 text-xs font-semibold text-neutral-700 dark:text-neutral-200">
                  <Sparkles
                    className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0"
                    aria-hidden="true"
                  />
                  <span>AI-Generated Summary</span>
                </div>
                <p className="privacy-sensitive text-sm sm:text-[15px] leading-relaxed text-neutral-800 dark:text-neutral-200 italic font-serif">
                  "{entry.summary}"
                </p>
              </section>
            )}

            {/* Full Written Narrative */}
            <section aria-label="Full journal content" className="space-y-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
                Full Entry Content
              </h2>
              {entry.content?.trim() ? (
                <div className="privacy-sensitive font-serif text-base sm:text-[17px] leading-[1.85] text-neutral-800 dark:text-neutral-200 whitespace-pre-wrap">
                  {entry.content}
                </div>
              ) : (
                <p className="text-sm italic text-neutral-400 dark:text-neutral-500">
                  No additional freeform narrative was recorded beyond the structured module fields below.
                </p>
              )}
            </section>

            {/* Category-Specific Structured Module Details */}

            {/* 1. Dream Details */}
            {entry.category === "Dream" && entry.dreamDetails && (
              <section className="space-y-6 pt-6 border-t border-gray-200/70 dark:border-neutral-800/80">
                <h2 className="text-sm font-semibold text-emerald-700 dark:text-emerald-400">
                  Dream Architecture & Subconscious Indices
                </h2>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4">
                  <div>
                    <span className="text-[11px] font-medium text-neutral-400 block">
                      Sleep Quality
                    </span>
                    <span className="text-sm font-semibold capitalize text-neutral-800 dark:text-neutral-200">
                      {entry.dreamDetails.sleepQuality}
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] font-medium text-neutral-400 block">
                      Time Woke
                    </span>
                    <span className="text-sm font-semibold tabular-nums text-neutral-800 dark:text-neutral-200">
                      {entry.dreamDetails.timeWokeUp || "N/A"}
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] font-medium text-neutral-400 block">
                      Dream Nature
                    </span>
                    <span className="text-sm font-semibold capitalize text-neutral-800 dark:text-neutral-200">
                      {entry.dreamDetails.dreamCategory}
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] font-medium text-neutral-400 block">
                      Lucidity Level
                    </span>
                    <span className="text-sm font-semibold capitalize text-neutral-800 dark:text-neutral-200">
                      {entry.dreamDetails.lucidityLevel}
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] font-medium text-neutral-400 block">
                      Waking Intensity
                    </span>
                    <span className="text-sm font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                      {entry.dreamDetails.intensity || 5} / 10
                    </span>
                  </div>
                </div>

                {(entry.dreamDetails.keyEmotions?.length > 0 ||
                  entry.dreamDetails.otherEmotion) && (
                  <div className="space-y-2 pt-2">
                    <span className="text-[11px] font-medium text-neutral-400 block">
                      Emotional Resonance
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {entry.dreamDetails.keyEmotions?.map((emo) => (
                        <span
                          key={emo}
                          className="text-xs font-medium px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-900/50"
                        >
                          {emo}
                        </span>
                      ))}
                      {entry.dreamDetails.otherEmotion && (
                        <span className="text-xs font-medium px-2.5 py-1 rounded-lg bg-gray-100 dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300 border border-gray-200 dark:border-neutral-800">
                          {entry.dreamDetails.otherEmotion}
                        </span>
                      )}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                  {entry.dreamDetails.symbols && (
                    <div className="p-4 rounded-2xl bg-white dark:bg-[#0E1017] border border-gray-200/70 dark:border-neutral-800">
                      <span className="text-[11px] font-medium text-neutral-400 block mb-1.5">
                        Symbols & Motifs
                      </span>
                      <p className="privacy-sensitive text-sm text-neutral-800 dark:text-neutral-200 leading-relaxed">
                        {entry.dreamDetails.symbols}
                      </p>
                    </div>
                  )}
                  {entry.dreamDetails.peopleOrAnimals && (
                    <div className="p-4 rounded-2xl bg-white dark:bg-[#0E1017] border border-gray-200/70 dark:border-neutral-800">
                      <span className="text-[11px] font-medium text-neutral-400 block mb-1.5">
                        People or Animals
                      </span>
                      <p className="privacy-sensitive text-sm text-neutral-800 dark:text-neutral-200 leading-relaxed">
                        {entry.dreamDetails.peopleOrAnimals}
                      </p>
                    </div>
                  )}
                  {entry.dreamDetails.places && (
                    <div className="p-4 rounded-2xl bg-white dark:bg-[#0E1017] border border-gray-200/70 dark:border-neutral-800">
                      <span className="text-[11px] font-medium text-neutral-400 block mb-1.5">
                        Places & Settings
                      </span>
                      <p className="privacy-sensitive text-sm text-neutral-800 dark:text-neutral-200 leading-relaxed">
                        {entry.dreamDetails.places}
                      </p>
                    </div>
                  )}
                </div>

                {entry.dreamDetails.meaningReflection && (
                  <div className="p-5 rounded-2xl bg-white dark:bg-[#0E1017] border border-gray-200/70 dark:border-neutral-800 space-y-1.5">
                    <span className="text-[11px] font-medium text-neutral-400 block">
                      Personal Meaning Reflection
                    </span>
                    <p className="privacy-sensitive font-serif text-sm sm:text-base leading-relaxed text-neutral-800 dark:text-neutral-200 whitespace-pre-wrap">
                      {entry.dreamDetails.meaningReflection}
                    </p>
                  </div>
                )}

                {entry.dreamDetails.realityCheckUsed && (
                  <div className="text-xs text-neutral-500 dark:text-neutral-400">
                    Reality Check Anchor:{" "}
                    <span className="font-semibold text-neutral-800 dark:text-neutral-200">
                      {entry.dreamDetails.realityCheckUsed}
                    </span>
                  </div>
                )}
              </section>
            )}

            {/* 2. Gratitude Details */}
            {entry.category === "Gratitude" && entry.gratitudeDetails && (
              <section className="space-y-4 pt-6 border-t border-gray-200/70 dark:border-neutral-800/80">
                <h2 className="text-sm font-semibold text-emerald-700 dark:text-emerald-400">
                  Gratitude & Daily Growth
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="p-4 rounded-2xl bg-white dark:bg-[#0E1017] border border-gray-200/70 dark:border-neutral-800 space-y-1.5">
                    <span className="text-[11px] font-medium text-neutral-400 block">
                      Grateful For
                    </span>
                    <p className="privacy-sensitive text-sm leading-relaxed text-neutral-800 dark:text-neutral-200">
                      {entry.gratitudeDetails.gratefulFor || "Not specified"}
                    </p>
                  </div>
                  <div className="p-4 rounded-2xl bg-white dark:bg-[#0E1017] border border-gray-200/70 dark:border-neutral-800 space-y-1.5">
                    <span className="text-[11px] font-medium text-neutral-400 block">
                      Small Win
                    </span>
                    <p className="privacy-sensitive text-sm leading-relaxed text-neutral-800 dark:text-neutral-200">
                      {entry.gratitudeDetails.smallWin || "Not specified"}
                    </p>
                  </div>
                  <div className="p-4 rounded-2xl bg-white dark:bg-[#0E1017] border border-gray-200/70 dark:border-neutral-800 space-y-1.5">
                    <span className="text-[11px] font-medium text-neutral-400 block">
                      Tomorrow's Improvement Goal
                    </span>
                    <p className="privacy-sensitive text-sm leading-relaxed text-neutral-800 dark:text-neutral-200">
                      {entry.gratitudeDetails.improvementGoal || "Not specified"}
                    </p>
                  </div>
                </div>
              </section>
            )}

            {/* 3. SWOT Details */}
            {entry.category === "SWOT" && entry.swotDetails && (
              <section className="space-y-6 pt-6 border-t border-gray-200/70 dark:border-neutral-800/80">
                <h2 className="text-sm font-semibold text-blue-700 dark:text-blue-400">
                  Strategic SWOT Matrix
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="p-4 rounded-2xl bg-white dark:bg-[#0E1017] border border-emerald-200/70 dark:border-emerald-900/40 space-y-2">
                    <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 block">
                      Strengths
                    </span>
                    <ul className="list-disc list-inside space-y-1 text-sm text-neutral-700 dark:text-neutral-300">
                      {(entry.swotDetails.strengths || []).filter(Boolean).length > 0 ? (
                        entry.swotDetails.strengths
                          .filter(Boolean)
                          .map((s, idx) => <li key={idx}>{s}</li>)
                      ) : (
                        <li className="list-none italic text-neutral-400">None logged</li>
                      )}
                    </ul>
                  </div>

                  <div className="p-4 rounded-2xl bg-white dark:bg-[#0E1017] border border-rose-200/70 dark:border-rose-900/40 space-y-2">
                    <span className="text-xs font-semibold text-rose-700 dark:text-rose-400 block">
                      Weaknesses
                    </span>
                    <ul className="list-disc list-inside space-y-1 text-sm text-neutral-700 dark:text-neutral-300">
                      {(entry.swotDetails.weaknesses || []).filter(Boolean).length > 0 ? (
                        entry.swotDetails.weaknesses
                          .filter(Boolean)
                          .map((s, idx) => <li key={idx}>{s}</li>)
                      ) : (
                        <li className="list-none italic text-neutral-400">None logged</li>
                      )}
                    </ul>
                  </div>

                  <div className="p-4 rounded-2xl bg-white dark:bg-[#0E1017] border border-blue-200/70 dark:border-blue-900/40 space-y-2">
                    <span className="text-xs font-semibold text-blue-700 dark:text-blue-400 block">
                      Opportunities
                    </span>
                    <ul className="list-disc list-inside space-y-1 text-sm text-neutral-700 dark:text-neutral-300">
                      {(entry.swotDetails.opportunities || []).filter(Boolean).length > 0 ? (
                        entry.swotDetails.opportunities
                          .filter(Boolean)
                          .map((s, idx) => <li key={idx}>{s}</li>)
                      ) : (
                        <li className="list-none italic text-neutral-400">None logged</li>
                      )}
                    </ul>
                  </div>

                  <div className="p-4 rounded-2xl bg-white dark:bg-[#0E1017] border border-amber-200/70 dark:border-amber-900/40 space-y-2">
                    <span className="text-xs font-semibold text-amber-700 dark:text-amber-400 block">
                      Threats
                    </span>
                    <ul className="list-disc list-inside space-y-1 text-sm text-neutral-700 dark:text-neutral-300">
                      {(entry.swotDetails.threats || []).filter(Boolean).length > 0 ? (
                        entry.swotDetails.threats
                          .filter(Boolean)
                          .map((s, idx) => <li key={idx}>{s}</li>)
                      ) : (
                        <li className="list-none italic text-neutral-400">None logged</li>
                      )}
                    </ul>
                  </div>
                </div>

                {/* Gauges */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 p-4 rounded-2xl bg-white dark:bg-[#0E1017] border border-gray-200/70 dark:border-neutral-800">
                  {[
                    { name: "Strength Level", value: entry.swotDetails.strengthLevel },
                    { name: "Weakness Impact", value: entry.swotDetails.weaknessImpact },
                    { name: "Opportunity Potential", value: entry.swotDetails.opportunityPotential },
                    { name: "Threat Severity", value: entry.swotDetails.threatSeverity },
                  ].map((s, i) => (
                    <div key={i} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-neutral-500 dark:text-neutral-400">
                          {s.name}
                        </span>
                        <span className="font-mono font-bold tabular-nums">
                          {s.value || 5}/10
                        </span>
                      </div>
                      <div className="w-full h-1.5 bg-gray-100 dark:bg-neutral-800 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-blue-500 rounded-full"
                          style={{ width: `${(s.value || 5) * 10}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                {entry.swotDetails.reflection && (
                  <div className="p-5 rounded-2xl bg-white dark:bg-[#0E1017] border border-gray-200/70 dark:border-neutral-800 space-y-1.5">
                    <span className="text-[11px] font-medium text-neutral-400 block">
                      Strategic Reflection
                    </span>
                    <p className="privacy-sensitive font-serif text-sm sm:text-base leading-relaxed text-neutral-800 dark:text-neutral-200 whitespace-pre-wrap">
                      {entry.swotDetails.reflection}
                    </p>
                  </div>
                )}

                {entry.swotDetails.actionPlan && entry.swotDetails.actionPlan.length > 0 && (
                  <div className="space-y-2">
                    <span className="text-xs font-medium text-neutral-500 block">
                      Identified Action Plan
                    </span>
                    <div className="overflow-x-auto rounded-2xl border border-gray-200/70 dark:border-neutral-800 bg-white dark:bg-[#0E1017]">
                      <table className="w-full border-collapse text-xs text-left">
                        <thead>
                          <tr className="bg-gray-50/70 dark:bg-neutral-900/70 border-b border-gray-200/70 dark:border-neutral-800 font-semibold text-neutral-600 dark:text-neutral-300">
                            <th className="p-3">Target</th>
                            <th className="p-3">Action Item</th>
                            <th className="p-3">Deadline</th>
                            <th className="p-3">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 dark:divide-neutral-800/80">
                          {entry.swotDetails.actionPlan.map((row) => (
                            <tr key={row.id}>
                              <td className="p-3 font-medium text-neutral-800 dark:text-neutral-200">
                                {row.problem}
                              </td>
                              <td className="p-3 text-neutral-700 dark:text-neutral-300">
                                {row.action}
                              </td>
                              <td className="p-3 font-mono tabular-nums text-neutral-500">
                                {row.deadline}
                              </td>
                              <td className="p-3 font-mono uppercase text-[11px]">
                                <span
                                  className={
                                    row.status === "completed"
                                      ? "text-emerald-600 dark:text-emerald-400 font-semibold"
                                      : row.status === "in-progress"
                                        ? "text-amber-600 dark:text-amber-400 font-semibold"
                                        : "text-neutral-500"
                                  }
                                >
                                  {row.status}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </section>
            )}

            {/* 4. Calling Details */}
            {entry.category === "Calling" && entry.callingDetails && (
              <section className="space-y-6 pt-6 border-t border-gray-200/70 dark:border-neutral-800/80">
                <h2 className="text-sm font-semibold text-purple-700 dark:text-purple-400">
                  Identity Evolution & Alignment Signals
                </h2>

                {entry.callingDetails.purpose && (
                  <div className="p-5 rounded-2xl bg-white dark:bg-[#0E1017] border border-gray-200/70 dark:border-neutral-800 space-y-1.5">
                    <span className="text-[11px] font-medium text-neutral-400 block">
                      Declared Purpose
                    </span>
                    <p className="privacy-sensitive font-serif text-base leading-relaxed text-neutral-800 dark:text-neutral-200">
                      {entry.callingDetails.purpose}
                    </p>
                  </div>
                )}

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 p-4 rounded-2xl bg-white dark:bg-[#0E1017] border border-gray-200/70 dark:border-neutral-800 text-center">
                  {[
                    { label: "Life Alignment", val: entry.callingDetails.lifeAlignment },
                    { label: "Mental Clarity", val: entry.callingDetails.mentalClarity },
                    { label: "Emotional Stability", val: entry.callingDetails.emotionalStability },
                    { label: "Purpose Direction", val: entry.callingDetails.purposeDirection },
                    { label: "Discipline", val: entry.callingDetails.disciplineConsistency },
                  ].map((m) => (
                    <div key={m.label} className="space-y-1">
                      <span className="text-[11px] text-neutral-400 block">{m.label}</span>
                      <span className="text-sm font-mono font-bold tabular-nums text-purple-700 dark:text-purple-400">
                        {m.val ?? 5} / 10
                      </span>
                    </div>
                  ))}
                </div>

                {entry.callingDetails.identityComparison &&
                  entry.callingDetails.identityComparison.length > 0 && (
                    <div className="overflow-x-auto rounded-2xl border border-gray-200/70 dark:border-neutral-800 bg-white dark:bg-[#0E1017]">
                      <table className="w-full border-collapse text-xs text-left">
                        <thead>
                          <tr className="bg-gray-50/70 dark:bg-neutral-900/70 border-b border-gray-200/70 dark:border-neutral-800 font-semibold text-neutral-600 dark:text-neutral-300">
                            <th className="p-3">Area</th>
                            <th className="p-3">Past Self</th>
                            <th className="p-3">Present Self</th>
                            <th className="p-3">Future Target</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 dark:divide-neutral-800/80">
                          {entry.callingDetails.identityComparison.map((row, idx) => (
                            <tr key={idx}>
                              <td className="p-3 font-semibold text-neutral-800 dark:text-neutral-200">
                                {row.area}
                              </td>
                              <td className="p-3 italic text-neutral-500">
                                {row.pastSelf || "N/A"}
                              </td>
                              <td className="p-3 text-neutral-800 dark:text-neutral-200">
                                {row.presentSelf || "N/A"}
                              </td>
                              <td className="p-3 font-medium text-purple-600 dark:text-purple-400">
                                {row.futureDirection || "N/A"}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                {entry.callingDetails.emotionalTracker &&
                  entry.callingDetails.emotionalTracker.length > 0 && (
                    <div className="space-y-2">
                      <span className="text-xs font-medium text-neutral-500 block">
                        Emotional Frequency Migration
                      </span>
                      <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-3">
                        {entry.callingDetails.emotionalTracker.map((row, idx) => (
                          <div
                            key={idx}
                            className="p-3 rounded-xl bg-white dark:bg-[#0E1017] border border-gray-200/70 dark:border-neutral-800 space-y-1 text-center"
                          >
                            <span className="text-xs font-semibold block text-neutral-800 dark:text-neutral-200">
                              {row.emotion}
                            </span>
                            <div className="text-[11px] font-mono text-neutral-500 space-x-2">
                              <span>Past: {row.pastFrequency}</span>
                              <span className="text-emerald-600 dark:text-emerald-400">
                                Now: {row.presentFrequency}
                              </span>
                            </div>
                            {row.desiredState && (
                              <span className="text-[10px] text-purple-600 dark:text-purple-400 block">
                                Target: {row.desiredState}
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                {entry.callingDetails.callingSignals && (
                  <div className="p-4 rounded-2xl bg-white dark:bg-[#0E1017] border border-gray-200/70 dark:border-neutral-800 space-y-1">
                    <span className="text-[11px] font-medium text-neutral-400 block">
                      Subconscious Signals Observed
                    </span>
                    <p className="privacy-sensitive font-serif text-sm leading-relaxed text-neutral-800 dark:text-neutral-200">
                      {entry.callingDetails.callingSignals}
                    </p>
                  </div>
                )}

                {entry.callingDetails.reflectionQuestions &&
                  entry.callingDetails.reflectionQuestions.some((q) => q.answer?.trim()) && (
                    <div className="space-y-3">
                      <span className="text-xs font-medium text-neutral-500 block">
                        Guided Calling Reflections
                      </span>
                      <div className="space-y-3">
                        {entry.callingDetails.reflectionQuestions
                          .filter((q) => q.answer?.trim())
                          .map((q, idx) => (
                            <div
                              key={idx}
                              className="p-4 rounded-2xl bg-white dark:bg-[#0E1017] border border-gray-200/70 dark:border-neutral-800 space-y-1"
                            >
                              <p className="text-xs font-semibold text-neutral-600 dark:text-neutral-300">
                                {q.question}
                              </p>
                              <p className="privacy-sensitive font-serif text-sm leading-relaxed text-neutral-800 dark:text-neutral-200">
                                {q.answer}
                              </p>
                            </div>
                          ))}
                      </div>
                    </div>
                  )}

                {entry.callingDetails.nextStep && (
                  <div className="p-4 rounded-2xl bg-purple-50/50 dark:bg-purple-950/20 border border-purple-200/70 dark:border-purple-900/40 space-y-1">
                    <span className="text-[11px] font-medium text-purple-700 dark:text-purple-400 block">
                      Next Alignment Step
                    </span>
                    <p className="privacy-sensitive text-sm font-medium text-neutral-800 dark:text-neutral-200">
                      {entry.callingDetails.nextStep}
                    </p>
                  </div>
                )}
              </section>
            )}

            {/* 5. Decision Details */}
            {entry.category === "Decision" && entry.decisionDetails && (
              <section className="space-y-6 pt-6 border-t border-gray-200/70 dark:border-neutral-800/80">
                <h2 className="text-sm font-semibold text-amber-700 dark:text-amber-400">
                  Weighted Decision Matrix
                </h2>

                {entry.decisionDetails.optionsComparison &&
                  entry.decisionDetails.optionsComparison.length > 0 && (
                    <div className="overflow-x-auto rounded-2xl border border-gray-200/70 dark:border-neutral-800 bg-white dark:bg-[#0E1017]">
                      <table className="w-full border-collapse text-xs text-left">
                        <thead>
                          <tr className="bg-gray-50/70 dark:bg-neutral-900/70 border-b border-gray-200/70 dark:border-neutral-800 font-semibold text-neutral-600 dark:text-neutral-300">
                            <th className="p-3">Option</th>
                            <th className="p-3">Benefits</th>
                            <th className="p-3">Risks</th>
                            <th className="p-3">Long-Term Impact</th>
                            <th className="p-3">Intuitive Vibe</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 dark:divide-neutral-800/80">
                          {entry.decisionDetails.optionsComparison.map((row) => (
                            <tr key={row.id}>
                              <td className="p-3 font-semibold text-neutral-800 dark:text-neutral-200">
                                {row.option}
                              </td>
                              <td className="p-3 text-emerald-700 dark:text-emerald-400">
                                {row.benefits || "N/A"}
                              </td>
                              <td className="p-3 text-rose-700 dark:text-rose-400">
                                {row.risks || "N/A"}
                              </td>
                              <td className="p-3 text-neutral-600 dark:text-neutral-400">
                                {row.longTermImpact || "N/A"}
                              </td>
                              <td className="p-3 italic text-neutral-700 dark:text-neutral-300">
                                {row.emotionalFeeling || "N/A"}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                {entry.decisionDetails.decisionHeatmap &&
                  entry.decisionDetails.decisionHeatmap.length > 0 && (
                    <div className="space-y-2">
                      <span className="text-xs font-medium text-neutral-500 block">
                        Multi-Factor Heatmap Rating Grid
                      </span>
                      <div className="overflow-x-auto rounded-2xl border border-gray-200/70 dark:border-neutral-800 bg-white dark:bg-[#0E1017]">
                        <table className="w-full border-collapse text-xs text-center">
                          <thead>
                            <tr className="bg-gray-50/70 dark:bg-neutral-900/70 border-b border-gray-200/70 dark:border-neutral-800 font-semibold text-neutral-600 dark:text-neutral-300">
                              <th className="p-3 text-left">Factor</th>
                              <th className="p-3">Option 1</th>
                              <th className="p-3">Option 2</th>
                              <th className="p-3">Option 3</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-100 dark:divide-neutral-800/80 tabular-nums font-mono">
                            {entry.decisionDetails.decisionHeatmap.map((row, idx) => (
                              <tr key={idx}>
                                <td className="p-3 text-left font-sans font-medium text-neutral-800 dark:text-neutral-200">
                                  {row.factor}
                                </td>
                                <td className="p-3 font-semibold text-emerald-700 dark:text-emerald-400">
                                  {row.option1Rating || 5} pts
                                </td>
                                <td className="p-3 font-semibold text-blue-700 dark:text-blue-400">
                                  {row.option2Rating || 5} pts
                                </td>
                                <td className="p-3 font-semibold text-purple-700 dark:text-purple-400">
                                  {row.option3Rating || 5} pts
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                {entry.decisionDetails.finalReflection && (
                  <div className="p-5 rounded-2xl bg-white dark:bg-[#0E1017] border border-gray-200/70 dark:border-neutral-800 space-y-1.5">
                    <span className="text-[11px] font-medium text-neutral-400 block">
                      Final Decision Reflection
                    </span>
                    <p className="privacy-sensitive font-serif text-sm sm:text-base leading-relaxed text-neutral-800 dark:text-neutral-200 whitespace-pre-wrap">
                      {entry.decisionDetails.finalReflection}
                    </p>
                  </div>
                )}
              </section>
            )}

            {/* 6. Habit Details */}
            {entry.category === "Habit" && entry.habitDetails && (
              <section className="space-y-6 pt-6 border-t border-gray-200/70 dark:border-neutral-800/80">
                <h2 className="text-sm font-semibold text-teal-700 dark:text-teal-400">
                  Habit Loops & Trigger Map
                </h2>

                {entry.habitDetails.triggerAnalysis &&
                  entry.habitDetails.triggerAnalysis.length > 0 && (
                    <div className="space-y-3">
                      {entry.habitDetails.triggerAnalysis.map((row) => (
                        <div
                          key={row.id}
                          className="p-4 rounded-2xl bg-white dark:bg-[#0E1017] border border-gray-200/70 dark:border-neutral-800 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4"
                        >
                          <div>
                            <span className="text-[11px] text-neutral-400 block">
                              Trigger Cue
                            </span>
                            <span className="text-sm font-semibold text-neutral-800 dark:text-neutral-100">
                              {row.trigger}
                            </span>
                          </div>
                          <div>
                            <span className="text-[11px] text-neutral-400 block">
                              Emotional Need
                            </span>
                            <span className="text-sm text-neutral-700 dark:text-neutral-300">
                              {row.emotion}
                            </span>
                          </div>
                          <div>
                            <span className="text-[11px] text-rose-500 block">
                              Routine Action
                            </span>
                            <span className="text-sm font-semibold text-rose-700 dark:text-rose-400">
                              {row.actionTaken}
                            </span>
                          </div>
                          <div>
                            <span className="text-[11px] text-emerald-500 block">
                              Consequence / Outcome
                            </span>
                            <span className="text-sm font-semibold text-emerald-700 dark:text-emerald-400">
                              {row.result}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                {entry.habitDetails.weeklyVisualization &&
                  entry.habitDetails.weeklyVisualization.length > 0 && (
                    <div className="space-y-2">
                      <span className="text-xs font-medium text-neutral-500 block">
                        Weekly Metric Snapshot
                      </span>
                      <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2.5">
                        {entry.habitDetails.weeklyVisualization.map((row, idx) => (
                          <div
                            key={idx}
                            className="p-3 rounded-xl bg-white dark:bg-[#0E1017] border border-gray-200/70 dark:border-neutral-800 text-center space-y-1.5"
                          >
                            <span className="text-xs font-semibold text-neutral-600 dark:text-neutral-300 block">
                              {row.day.slice(0, 3)}
                            </span>
                            <div className="text-[11px] font-mono tabular-nums space-y-0.5 uppercase">
                              <div className="text-emerald-600 dark:text-emerald-400">
                                E: {row.energy}
                              </div>
                              <div className="text-blue-600 dark:text-blue-400">
                                F: {row.focus}
                              </div>
                              <div className="text-purple-600 dark:text-purple-400">
                                M: {row.mood}
                              </div>
                              <div className="text-amber-600 dark:text-amber-400">
                                D: {row.discipline}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                {entry.habitDetails.insight && (
                  <div className="p-5 rounded-2xl bg-white dark:bg-[#0E1017] border border-gray-200/70 dark:border-neutral-800 space-y-1.5">
                    <span className="text-[11px] font-medium text-neutral-400 block">
                      Behavioral Insight
                    </span>
                    <p className="privacy-sensitive font-serif text-sm sm:text-base leading-relaxed text-neutral-800 dark:text-neutral-200 whitespace-pre-wrap">
                      {entry.habitDetails.insight}
                    </p>
                  </div>
                )}
              </section>
            )}

            {/* Quiet Reading Footer */}
            <footer className="pt-6 border-t border-gray-200/70 dark:border-neutral-800/80 flex flex-wrap items-center justify-between gap-3 text-xs text-neutral-400 dark:text-neutral-500">
              <span className="font-mono tabular-nums">
                Entry ID: {entry.id.slice(0, 8)}
              </span>
              <span className="hidden sm:inline">
                Press Esc to close · Left / Right arrows to browse entries
              </span>
            </footer>
          </article>
        </div>
      </div>
    </div>
  );
}
