import { useState, useMemo } from "react";
import { JournalEntry } from "../types";
import { extractEntryMatchSnippet, normalizeTag } from "../entrySearch";
import { estimateEntryReadingTime, formatRelativeTimestamp, hasGeneratedSummary } from "../utils";
import { 
  ChevronDown, 
  ChevronUp, 
  Trash2, 
  Copy, 
  Sparkles, 
  Calendar, 
  ExternalLink,
  Sunset,
  Clock,
  Compass,
  FileCheck,
  Check,
  Printer,
  Search,
  TrendingUp,
  TrendingDown,
  Minus,
  Maximize2,
  Star,
  Loader2
} from "lucide-react";

interface EntryCardProps {
  entry: JournalEntry;
  onDelete: (id: string) => void;
  onDuplicate: (entry: JournalEntry) => void;
  onToggleFavorite?: (id: string) => void;
  onGenerateSummary?: (entry: JournalEntry) => Promise<void> | void;
  onOpenFullScreen?: (entry: JournalEntry) => void;
  selectedTags?: string[];
  onToggleTag?: (tag: string) => void;
  searchQuery?: string;
  nowMs?: number;
}

function renderHighlightedText(text: string, tokens: string[]) {
  if (!tokens.length) return text;
  const escaped = tokens
    .map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .filter(Boolean);
  if (!escaped.length) return text;
  const regex = new RegExp(`(${escaped.join("|")})`, "gi");
  const parts = text.split(regex);
  return parts.map((part, idx) =>
    idx % 2 === 1 ? (
      <mark
        key={idx}
        className="bg-emerald-100 dark:bg-emerald-900/60 text-emerald-900 dark:text-emerald-200 rounded px-0.5 font-semibold"
      >
        {part}
      </mark>
    ) : (
      part
    )
  );
}

export default function EntryCard({
  entry,
  onDelete,
  onDuplicate,
  onToggleFavorite,
  onGenerateSummary,
  onOpenFullScreen,
  selectedTags = [],
  onToggleTag,
  searchQuery = "",
  nowMs,
}: EntryCardProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [copiedRaw, setCopiedRaw] = useState(false);
  const [isGeneratingSummary, setIsGeneratingSummary] = useState(false);
  const [summaryError, setSummaryError] = useState<string | null>(null);
  const entryHasSummary = hasGeneratedSummary(entry.summary);

  const matchSnippet = useMemo(
    () => extractEntryMatchSnippet(entry, searchQuery),
    [entry, searchQuery]
  );

  const formattedDate = new Date(entry.timestamp).toLocaleDateString("en-US", {
    weekday: "short",
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });

  const relativeTimestamp = formatRelativeTimestamp(entry.timestamp, nowMs);
  const readingTime = useMemo(() => estimateEntryReadingTime(entry), [entry]);

  // Export utility for exporting to Notion or direct printing
  const copyNotionStyle = () => {
    let text = `# ${entry.category} Log - ${formattedDate}\n\n`;
    text += `**Sentiment**: ${entry.sentiment.toUpperCase()}\n`;
    text += `**Tags**: ${entry.moodTags?.join(", ")}\n`;
    text += `**AI Insight**: ${entry.summary}\n\n`;
    text += `## Main Content\n${entry.content}\n\n`;

    if (entry.category === "SWOT" && entry.swotDetails) {
      const sw = entry.swotDetails;
      text += `## SWOT Details\n`;
      text += `* **Objective**: ${sw.objective}\n`;
      text += `* **Strengths**: ${sw.strengths?.filter(Boolean).join(", ")}\n`;
      text += `* **Weaknesses**: ${sw.weaknesses?.filter(Boolean).join(", ")}\n`;
      text += `* **Opportunities**: ${sw.opportunities?.filter(Boolean).join(", ")}\n`;
      text += `* **Threats**: ${sw.threats?.filter(Boolean).join(", ")}\n`;
      text += `* **Visual scores**: Strengths ${sw.strengthLevel}/10, Weakness Impact ${sw.weaknessImpact}/10, Opportunities ${sw.opportunityPotential}/10, Threats ${sw.threatSeverity}/10\n`;
    } else if (entry.category === "Calling" && entry.callingDetails) {
      const cd = entry.callingDetails;
      text += `## Calling & Alignment\n`;
      text += `* **Declared Purpose**: ${cd.purpose}\n`;
      text += `* **Next Alignment Step**: ${cd.nextStep}\n`;
    }

    navigator.clipboard.writeText(text);
    setCopiedRaw(true);
    setTimeout(() => setCopiedRaw(false), 2500);
  };

  const normalizedSentiment = (entry.sentiment || "neutral") as "positive" | "neutral" | "negative";

  const sentimentConfig = {
    positive: {
      label: "Positive",
      Icon: TrendingUp,
      cardBorder: "border-emerald-300/80 dark:border-emerald-800/70 hover:border-emerald-400 dark:hover:border-emerald-700",
      topAccent: "bg-emerald-500",
      indicatorDot: "bg-emerald-500",
      badgeStyle: "bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/70",
      iconClass: "text-emerald-600 dark:text-emerald-400",
    },
    neutral: {
      label: "Neutral",
      Icon: Minus,
      cardBorder: "border-amber-200/85 dark:border-amber-800/50 hover:border-amber-300 dark:hover:border-amber-700/70",
      topAccent: "bg-amber-400 dark:bg-amber-500",
      indicatorDot: "bg-amber-400 dark:bg-amber-500",
      badgeStyle: "bg-amber-50/70 dark:bg-amber-950/20 text-amber-800 dark:text-amber-300 border-amber-200/80 dark:border-amber-800/50",
      iconClass: "text-amber-600 dark:text-amber-400",
    },
    negative: {
      label: "Negative",
      Icon: TrendingDown,
      cardBorder: "border-rose-300/80 dark:border-rose-800/70 hover:border-rose-400 dark:hover:border-rose-700",
      topAccent: "bg-rose-500",
      indicatorDot: "bg-rose-500",
      badgeStyle: "bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800/70",
      iconClass: "text-rose-600 dark:text-rose-400",
    },
  }[normalizedSentiment] || {
    label: "Neutral",
    Icon: Minus,
    cardBorder: "border-amber-200/85 dark:border-amber-800/50 hover:border-amber-300 dark:hover:border-amber-700/70",
    topAccent: "bg-amber-400 dark:bg-amber-500",
    indicatorDot: "bg-amber-400 dark:bg-amber-500",
    badgeStyle: "bg-amber-50/70 dark:bg-amber-950/20 text-amber-800 dark:text-amber-300 border-amber-200/80 dark:border-amber-800/50",
    iconClass: "text-amber-600 dark:text-amber-400",
  };

  const SentimentIcon = sentimentConfig.Icon;

  return (
    <div 
      id={`entry-node-${entry.id}`}
      data-sentiment={normalizedSentiment}
      role={onOpenFullScreen ? "button" : undefined}
      tabIndex={onOpenFullScreen ? 0 : undefined}
      aria-label={onOpenFullScreen ? `Open ${entry.category} reflection entry in full screen` : undefined}
      onClick={() => onOpenFullScreen?.(entry)}
      onKeyDown={(e) => {
        if (!onOpenFullScreen) return;
        if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          onOpenFullScreen(entry);
        }
      }}
      className={`group relative overflow-hidden bg-white dark:bg-[#0E1017] rounded-3xl p-5 border shadow-xs hover:shadow-md transition-all text-left space-y-4 ${sentimentConfig.cardBorder} ${entry.favorite ? "ring-1 ring-amber-400/45 dark:ring-amber-500/35" : ""} ${onOpenFullScreen ? "cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40" : ""}`}
    >
      {/* Top Color-Coded Sentiment Accent Strip */}
      <div
        aria-hidden="true"
        data-preserve-sentiment="true"
        className={`absolute top-0 left-0 right-0 h-1 ${sentimentConfig.topAccent}`}
      />

      {/* Header Summary */}
      <div className="flex justify-between items-start gap-3">
        <div className="space-y-1.5 flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[10px] font-bold uppercase tracking-widest bg-gray-55 dark:bg-neutral-900 border border-gray-100 dark:border-neutral-800 rounded-full px-2.5 py-0.5 text-neutral-500 dark:text-neutral-400">
              {entry.category}
            </span>
            <span
              data-testid="entry-sentiment-indicator"
              data-preserve-sentiment="true"
              title={`AI-analyzed emotional sentiment: ${sentimentConfig.label}`}
              className={`inline-flex items-center gap-1.5 text-[9px] font-mono font-bold px-2 py-0.5 rounded-full border ${sentimentConfig.badgeStyle}`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${sentimentConfig.indicatorDot}`} aria-hidden="true" />
              <SentimentIcon className={`w-2.5 h-2.5 ${sentimentConfig.iconClass}`} aria-hidden="true" />
              <span>{sentimentConfig.label.toUpperCase()}</span>
            </span>
            {entry.favorite && (
              <span
                data-testid="entry-pinned-badge"
                data-preserve-sentiment="true"
                className="inline-flex items-center gap-1 text-[9px] font-mono font-bold px-2 py-0.5 rounded-full border bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800/60"
              >
                <Star className="w-2.5 h-2.5 fill-amber-400 text-amber-500" aria-hidden="true" />
                <span>PINNED</span>
              </span>
            )}
          </div>

          {/* Dream/Decision dynamic titles */}
          <h3 className="text-sm font-bold text-neutral-800 dark:text-neutral-100 line-clamp-1">
            {entry.category === "Dream" && entry.dreamDetails?.title && `Dream: ${entry.dreamDetails.title}`}
            {entry.category === "SWOT" && entry.swotDetails?.objective && `Strategic SWOT: ${entry.swotDetails.objective}`}
            {entry.category === "Decision" && entry.decisionDetails?.decisionTitle && `Decision: ${entry.decisionDetails.decisionTitle}`}
            {entry.category === "Calling" && `Present vs Past Calling Analysis`}
            {entry.category === "Habit" && entry.habitDetails?.habitName && `Habit Loop: ${entry.habitDetails.habitName}`}
            {entry.category === "Gratitude" && `Gratitude Reflection Log`}
          </h3>

          <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-neutral-400 dark:text-neutral-500">
            <Calendar className="w-3 h-3 shrink-0" />
            {relativeTimestamp && (
              <>
                <time
                  dateTime={entry.timestamp}
                  title={`Captured ${formattedDate}`}
                  data-testid="entry-relative-timestamp"
                  className="font-medium text-emerald-600 dark:text-emerald-400 tabular-nums whitespace-nowrap"
                >
                  {relativeTimestamp}
                </time>
                <span aria-hidden="true">·</span>
              </>
            )}
            <span className="truncate">{formattedDate}</span>
            <span aria-hidden="true">·</span>
            <span
              data-testid="entry-reading-time"
              title={`Estimated reading time: ${readingTime.label} (${readingTime.wordCount} ${readingTime.wordCount === 1 ? "word" : "words"})`}
              className="inline-flex items-center gap-1 font-mono tabular-nums whitespace-nowrap shrink-0 text-neutral-500 dark:text-neutral-400"
            >
              <Clock className="w-2.5 h-2.5 shrink-0 opacity-80" aria-hidden="true" />
              <span>{readingTime.label}</span>
            </span>
          </div>
        </div>

        {/* Expansion / Option icons */}
        <div className="flex items-center gap-1 shrink-0">
          {onToggleFavorite && (
            <button
              type="button"
              data-testid="entry-star-button"
              data-preserve-sentiment="true"
              aria-pressed={Boolean(entry.favorite)}
              aria-label={
                entry.favorite
                  ? "Unstar and unpin reflection entry"
                  : "Star reflection entry to pin for quick access"
              }
              title={
                entry.favorite
                  ? "Unpin from favorites"
                  : "Star & pin reflection for quick access"
              }
              onClick={(e) => {
                e.stopPropagation();
                onToggleFavorite(entry.id);
              }}
              className={`p-2 rounded-xl transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/50 ${
                entry.favorite
                  ? "text-amber-500 bg-amber-50 dark:bg-amber-950/30 hover:bg-amber-100/80 dark:hover:bg-amber-950/50"
                  : "text-neutral-400 hover:text-amber-500 hover:bg-amber-50/50 dark:hover:bg-neutral-900"
              }`}
            >
              <Star
                className={`w-3.5 h-3.5 transition-transform ${
                  entry.favorite ? "fill-amber-400 text-amber-500 scale-105" : ""
                }`}
              />
            </button>
          )}

          {onOpenFullScreen && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenFullScreen(entry);
              }}
              className="p-2 text-neutral-400 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-emerald-50/60 dark:hover:bg-emerald-950/30 rounded-xl transition-all cursor-pointer"
              title="Open Full Screen Reading Mode"
              aria-label="Open entry in full screen"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
          )}

          <button 
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              copyNotionStyle();
            }}
            className="p-2 text-neutral-400 hover:text-emerald-500 hover:bg-gray-50 dark:hover:bg-neutral-900 rounded-xl transition-all cursor-pointer"
            title="Export Notion-style text"
          >
            {copiedRaw ? <Check className="w-3.5 h-3.5 text-emerald-500 animate-bounce" /> : <Copy className="w-3.5 h-3.5" />}
          </button>

          <button 
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDuplicate(entry);
            }}
            className="p-2 text-neutral-400 hover:text-purple-500 hover:bg-gray-50 dark:hover:bg-neutral-900 rounded-xl transition-all cursor-pointer"
            title="Duplicate template values into draft"
          >
            <ExternalLink className="w-3.5 h-3.5" />
          </button>

          <button 
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDelete(entry.id);
            }}
            className="p-2 text-neutral-400 hover:text-rose-500 hover:bg-rose-50/40 rounded-xl transition-all cursor-pointer"
            title="Delete Log"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>

          <button 
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIsExpanded(!isExpanded);
            }}
            className="p-2 bg-gray-50 dark:bg-neutral-900 text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-250 rounded-xl border border-gray-100 dark:border-neutral-800 cursor-pointer"
            title={isExpanded ? "Collapse inline preview" : "Expand inline preview"}
          >
            {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Brief Summary Sentence or Generate AI Summary Button */}
      {entryHasSummary ? (
        <div
          data-testid="entry-ai-summary"
          className="flex gap-2 p-3 bg-emerald-50/20 dark:bg-emerald-950/15 rounded-2xl border border-emerald-50/50 dark:border-emerald-900/10 text-xs items-center"
        >
          <Sparkles className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
          <p className="privacy-sensitive text-neutral-700 dark:text-neutral-350 italic leading-relaxed">
            "{matchSnippet ? renderHighlightedText(entry.summary, matchSnippet.tokens) : entry.summary}"
          </p>
        </div>
      ) : onGenerateSummary ? (
        <div className="space-y-1.5">
          <button
            type="button"
            data-testid="entry-generate-summary-button"
            disabled={isGeneratingSummary}
            onClick={async (e) => {
              e.stopPropagation();
              if (isGeneratingSummary) return;
              setSummaryError(null);
              setIsGeneratingSummary(true);
              try {
                await onGenerateSummary(entry);
              } catch (err) {
                setSummaryError(
                  err instanceof Error
                    ? err.message
                    : "Failed to generate AI summary."
                );
              } finally {
                setIsGeneratingSummary(false);
              }
            }}
            title="Generate a one-sentence TL;DR summary with Gemini"
            aria-label="Generate AI Summary"
            className="w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-2xl border border-dashed border-emerald-300/80 dark:border-emerald-800/70 bg-emerald-50/30 dark:bg-emerald-950/15 hover:bg-emerald-50/70 dark:hover:bg-emerald-950/30 text-xs font-medium text-emerald-700 dark:text-emerald-300 transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-wait focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40"
          >
            <span className="inline-flex items-center gap-2">
              {isGeneratingSummary ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
              ) : (
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>
                {isGeneratingSummary
                  ? "Generating AI Summary..."
                  : "Generate AI Summary"}
              </span>
            </span>
            <span className="text-[10px] font-mono text-emerald-600/80 dark:text-emerald-400/80 whitespace-nowrap shrink-0">
              TL;DR
            </span>
          </button>
          {summaryError && (
            <p
              role="alert"
              data-testid="entry-generate-summary-error"
              className="text-[11px] text-rose-600 dark:text-rose-400 px-1"
            >
              {summaryError}
            </p>
          )}
        </div>
      ) : null}

      {/* Full-Text Content Match Preview (shown when search query matches content/fields beyond summary) */}
      {matchSnippet &&
        !isExpanded &&
        matchSnippet.text !== entry.summary?.replace(/\s+/g, " ").trim() && (
        <div className="flex items-start gap-2 px-3 py-2 rounded-xl bg-gray-50/90 dark:bg-neutral-900/70 border border-gray-100 dark:border-neutral-800/80 text-[11px] text-neutral-600 dark:text-neutral-300">
          <Search className="w-3 h-3 text-emerald-500 shrink-0 mt-0.5" />
          <p className="privacy-sensitive leading-snug font-serif">
            {renderHighlightedText(matchSnippet.text, matchSnippet.tokens)}
          </p>
        </div>
      )}

      {/* Clickable Mood Tag Filter Chips */}
      {entry.moodTags && entry.moodTags.length > 0 && (
        <div
          className="flex flex-wrap items-center gap-1.5"
          role="group"
          aria-label="Entry mood tags for rapid filtering"
        >
          {entry.moodTags.map((tag) => {
            const canonical = normalizeTag(tag);
            const isSelected = selectedTags.some((t) => normalizeTag(t) === canonical);

            if (onToggleTag) {
              return (
                <button
                  key={tag}
                  type="button"
                  data-testid="entry-mood-tag-chip"
                  aria-pressed={isSelected}
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleTag(canonical);
                  }}
                  title={isSelected ? `Remove ${canonical} filter` : `Filter journal cards by ${canonical}`}
                  className={`inline-flex items-center gap-1 text-[11px] font-mono rounded-full px-2.5 py-0.5 border transition-all cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40 ${
                    isSelected
                      ? "bg-emerald-600 dark:bg-emerald-500 border-emerald-600 dark:border-emerald-500 text-white dark:text-neutral-950 font-semibold shadow-2xs"
                      : "bg-gray-50 dark:bg-neutral-900 border-gray-200/80 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300 hover:border-emerald-300 dark:hover:border-emerald-700 hover:bg-emerald-50/70 dark:hover:bg-emerald-950/30 hover:text-emerald-700 dark:hover:text-emerald-300"
                  }`}
                >
                  {isSelected && <Check className="w-2.5 h-2.5 stroke-[3] shrink-0" aria-hidden="true" />}
                  <span>{canonical}</span>
                </button>
              );
            }

            return (
              <span
                key={tag}
                className="text-[11px] text-neutral-500 dark:text-neutral-400 font-mono whitespace-nowrap shrink-0"
              >
                {canonical}
              </span>
            );
          })}
        </div>
      )}

      {/* Expanded Block (Gives full Visual layouts) */}
      {isExpanded && (
        <div className="border-t border-gray-50 dark:border-neutral-850 pt-4 space-y-4 text-xs text-neutral-700 dark:text-neutral-320 leading-relaxed transition-all duration-300">
          
          {/* Main content writeup */}
          {entry.content && (
            <div className="space-y-1 text-left bg-gray-55 dark:bg-neutral-900/40 p-3.5 rounded-2xl border border-gray-100/40 dark:border-neutral-850/40">
              <span className="text-[9px] uppercase font-bold text-neutral-400 tracking-wider block">Description Timeline</span>
              <p className="privacy-sensitive font-serif whitespace-pre-wrap">
                {matchSnippet
                  ? renderHighlightedText(entry.content, matchSnippet.tokens)
                  : entry.content}
              </p>
            </div>
          )}

          {/* DYNAMIC TEMPLATE RENDERINGS */}

          {/* A. Dream Journal past render */}
          {entry.category === "Dream" && entry.dreamDetails && (
            <div className="p-4 bg-emerald-50/10 dark:bg-emerald-950/10 border border-emerald-100/40 dark:border-emerald-900/30 rounded-2xl space-y-3.5">
              <div className="flex justify-between items-center text-[10px] font-bold text-emerald-700 dark:text-emerald-400 uppercase tracking-widest border-b border-emerald-100/30 dark:border-emerald-900/20 pb-1.5">
                <span>Subconscious Indices</span>
                <span className="font-mono">Quality: {entry.dreamDetails.sleepQuality}</span>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-left">
                <div>
                  <span className="text-[9px] text-neutral-400 block font-bold uppercase">Time Woke</span>
                  <span className="font-semibold text-neutral-800 dark:text-neutral-200">{entry.dreamDetails.timeWokeUp || "N/A"}</span>
                </div>
                <div>
                  <span className="text-[9px] text-neutral-400 block font-bold uppercase">Dream Nature</span>
                  <span className="font-semibold capitalize text-neutral-800 dark:text-neutral-200">{entry.dreamDetails.dreamCategory}</span>
                </div>
                <div>
                  <span className="text-[9px] text-neutral-400 block font-bold uppercase">Lucidity Level</span>
                  <span className="font-semibold text-neutral-800 dark:text-neutral-200">{entry.dreamDetails.lucidityLevel}</span>
                </div>
                <div>
                  <span className="text-[9px] text-neutral-400 block font-bold uppercase">Waking Intensity</span>
                  <span className="font-bold text-emerald-600 dark:text-emerald-400">{entry.dreamDetails.intensity || 5} / 10</span>
                </div>
              </div>
              
              {/* Key emotions & other emotions */}
              <div className="pt-2.5 border-t border-emerald-100/20 flex flex-wrap gap-y-2 gap-x-6">
                {entry.dreamDetails.keyEmotions && entry.dreamDetails.keyEmotions.length > 0 && (
                  <div>
                    <span className="text-[9px] text-neutral-450 uppercase block font-bold">Key Emotions</span>
                    <div className="flex flex-wrap gap-1 mt-1">
                      {entry.dreamDetails.keyEmotions.map(emo => (
                        <span key={emo} className="bg-emerald-100/30 dark:bg-emerald-950/40 text-emerald-850 dark:text-emerald-300 font-bold px-2 py-0.5 rounded text-[10px]">
                          {emo}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                {entry.dreamDetails.otherEmotion && (
                  <div>
                    <span className="text-[9px] text-neutral-450 uppercase block font-bold">Other Emotions</span>
                    <span className="font-medium text-neutral-800 dark:text-neutral-200 mt-1 block bg-gray-50/50 dark:bg-neutral-900 border border-gray-100/50 dark:border-neutral-800 px-2.5 py-0.5 rounded text-[10px]">
                      {entry.dreamDetails.otherEmotion}
                    </span>
                  </div>
                )}
              </div>
              
              {/* Separated Symbols, People & Places grids */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2.5 border-t border-emerald-100/20">
                {entry.dreamDetails.symbols && (
                  <div className="bg-white/40 dark:bg-[#07080b]/30 p-2.5 rounded-xl border border-emerald-100/10">
                    <span className="text-[9px] text-neutral-400 uppercase block font-bold">Symbols (elements)</span>
                    <p className="italic text-neutral-800 dark:text-neutral-200 mt-1">"{entry.dreamDetails.symbols}"</p>
                  </div>
                )}
                {entry.dreamDetails.peopleOrAnimals && (
                  <div className="bg-white/40 dark:bg-[#07080b]/30 p-2.5 rounded-xl border border-emerald-100/10">
                    <span className="text-[9px] text-neutral-400 uppercase block font-bold">People or Animals</span>
                    <p className="italic text-neutral-800 dark:text-neutral-200 mt-1">"{entry.dreamDetails.peopleOrAnimals}"</p>
                  </div>
                )}
                {entry.dreamDetails.places && (
                  <div className="bg-white/40 dark:bg-[#07080b]/30 p-2.5 rounded-xl border border-emerald-100/15">
                    <span className="text-[9px] text-neutral-400 uppercase block font-bold">Places (Locations)</span>
                    <p className="italic text-neutral-800 dark:text-neutral-200 mt-1">"{entry.dreamDetails.places}"</p>
                  </div>
                )}
              </div>

              {entry.dreamDetails.realityCheckUsed && (
                <div className="text-[10px] bg-white dark:bg-neutral-900 p-2 rounded-xl text-neutral-500 border border-emerald-100/10">
                  Reality Check Anchor: <span className="font-bold text-neutral-800 dark:text-neutral-200">{entry.dreamDetails.realityCheckUsed}</span>
                </div>
              )}
            </div>
          )}

          {/* B. SWOT past render */}
          {entry.category === "SWOT" && entry.swotDetails && (
            <div className="p-4 bg-blue-50/10 dark:bg-blue-950/10 border border-blue-100/40 dark:border-blue-900/30 rounded-2xl space-y-4">
              <div className="text-[10px] font-bold text-blue-700 dark:text-blue-400 uppercase tracking-widest border-b border-blue-100/30 pb-1.5">
                SWOT Strategy Landscape Diagram
              </div>

              {/* Dynamic 2x2 grid */}
              <div className="grid grid-cols-2 gap-3 text-left">
                <div className="p-2.5 bg-white dark:bg-[#07080b] rounded-xl border border-emerald-100/30 dark:border-emerald-900/20">
                  <span className="text-[9px] block font-bold text-emerald-700 dark:text-emerald-400 uppercase mb-1">Strengths</span>
                  <ul className="list-disc list-inside space-y-0.5 text-[11px]">
                    {(entry.swotDetails.strengths || []).filter(Boolean).map((s, idx) => <li key={idx}>{s}</li>)}
                    {!(entry.swotDetails.strengths || []).some(Boolean) && <span className="text-neutral-400 italic">None logged</span>}
                  </ul>
                </div>
                <div className="p-2.5 bg-white dark:bg-[#07080b] rounded-xl border border-rose-100/30 dark:border-rose-900/20">
                  <span className="text-[9px] block font-bold text-rose-700 dark:text-rose-400 uppercase mb-1">Weaknesses</span>
                  <ul className="list-disc list-inside space-y-0.5 text-[11px]">
                    {(entry.swotDetails.weaknesses || []).filter(Boolean).map((s, idx) => <li key={idx}>{s}</li>)}
                    {!(entry.swotDetails.weaknesses || []).some(Boolean) && <span className="text-neutral-400 italic">None logged</span>}
                  </ul>
                </div>
                <div className="p-2.5 bg-white dark:bg-[#07080b] rounded-xl border border-blue-100/30 dark:border-blue-900/30">
                  <span className="text-[9px] block font-bold text-blue-700 dark:text-blue-400 uppercase mb-1">Opportunities</span>
                  <ul className="list-disc list-inside space-y-0.5 text-[11px]">
                    {(entry.swotDetails.opportunities || []).filter(Boolean).map((s, idx) => <li key={idx}>{s}</li>)}
                    {!(entry.swotDetails.opportunities || []).some(Boolean) && <span className="text-neutral-400 italic">None logged</span>}
                  </ul>
                </div>
                <div className="p-2.5 bg-white dark:bg-[#07080b] rounded-xl border border-amber-100/30 dark:border-amber-900/30">
                  <span className="text-[9px] block font-bold text-amber-700 dark:text-amber-400 uppercase mb-1">Threats</span>
                  <ul className="list-disc list-inside space-y-0.5 text-[11px]">
                    {(entry.swotDetails.threats || []).filter(Boolean).map((s, idx) => <li key={idx}>{s}</li>)}
                    {!(entry.swotDetails.threats || []).some(Boolean) && <span className="text-neutral-400 italic">None logged</span>}
                  </ul>
                </div>
              </div>

              {/* Progress Gauges */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 bg-gray-55 dark:bg-neutral-900/60 p-3 rounded-2xl">
                {[
                  { name: "Strength", value: entry.swotDetails.strengthLevel },
                  { name: "Weakness Impact", value: entry.swotDetails.weaknessImpact },
                  { name: "Opportunity Potential", value: entry.swotDetails.opportunityPotential },
                  { name: "Threat Severity", value: entry.swotDetails.threatSeverity }
                ].map((s, i) => (
                  <div key={i} className="text-center space-y-1">
                    <span className="text-[9px] font-bold uppercase text-neutral-400 block">{s.name}</span>
                    <div className="w-full h-1 bg-gray-100 dark:bg-neutral-800 rounded-full overflow-hidden">
                      <div className="h-full bg-blue-500 rounded-full" style={{ width: `${(s.value || 5) * 10}%` }}></div>
                    </div>
                    <span className="text-[10px] font-mono font-bold">{s.value || 5}/10</span>
                  </div>
                ))}
              </div>

              {/* Action plan */}
              {entry.swotDetails.actionPlan && entry.swotDetails.actionPlan.length > 0 && (
                <div className="space-y-1.5 pt-2">
                  <span className="text-[9px] font-bold text-neutral-400 uppercase block pl-1">Identified Actions Plan</span>
                  <div className="rounded-xl border border-gray-100 dark:border-neutral-850 overflow-hidden text-left bg-white dark:bg-[#0E1017]">
                    <table className="w-full border-collapse text-[11px]">
                      <thead>
                        <tr className="bg-gray-50/50 dark:bg-neutral-900 font-bold border-b border-gray-100 dark:border-neutral-850">
                          <th className="p-2">Target</th>
                          <th className="p-2">Action Item</th>
                          <th className="p-2">Deadline</th>
                          <th className="p-2">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100 dark:divide-neutral-850">
                        {entry.swotDetails.actionPlan.map((row) => (
                          <tr key={row.id}>
                            <td className="p-2 text-neutral-800 dark:text-neutral-200 font-medium">{row.problem}</td>
                            <td className="p-2">{row.action}</td>
                            <td className="p-2 text-neutral-400 font-mono">{row.deadline}</td>
                            <td className="p-2">
                              <span className={`px-1.5 py-0.5 rounded-full text-[9px] font-bold ${
                                row.status === "completed" ? "bg-emerald-50 dark:bg-emerald-950/20 text-emerald-600 dark:text-emerald-400" :
                                row.status === "in-progress" ? "bg-amber-50 dark:bg-amber-950/20 text-amber-600 dark:text-amber-400" :
                                "bg-gray-50 dark:bg-neutral-900 text-neutral-500"
                              }`}>
                                {row.status.toUpperCase()}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* C. Past vs Present Calling past render */}
          {entry.category === "Calling" && entry.callingDetails && (
            <div className="p-4 bg-purple-50/10 dark:bg-purple-950/10 border border-purple-100/40 dark:border-purple-900/30 rounded-2xl space-y-4">
              <div className="text-[10px] font-bold text-purple-700 dark:text-purple-400 uppercase tracking-widest border-b border-purple-100/30 pb-1.5 flex justify-between">
                <span>Authentic Identity Evolution Table</span>
                <span>Clarity Index: {entry.callingDetails.lifeAlignment || 5}/10</span>
              </div>

              {entry.callingDetails.identityComparison && (
                <div className="overflow-x-auto rounded-xl border border-gray-100 dark:border-neutral-850 bg-white dark:bg-[#0E1017]">
                  <table className="w-full border-collapse text-[11px] text-left">
                    <thead>
                      <tr className="bg-gray-50/50 dark:bg-neutral-900 font-bold border-b border-gray-100 dark:border-neutral-850">
                        <th className="p-2">Area</th>
                        <th className="p-2">Past Self</th>
                        <th className="p-2">Present Self</th>
                        <th className="p-2">Future Target</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-105 dark:divide-neutral-850">
                      {entry.callingDetails.identityComparison.map((row, idx) => (
                        <tr key={idx}>
                          <td className="p-2 font-bold bg-gray-50/10 text-neutral-700 dark:text-neutral-300">{row.area}</td>
                          <td className="p-2 italic text-neutral-500">{row.pastSelf || "N/A"}</td>
                          <td className="p-2 text-neutral-800 dark:text-neutral-200">{row.presentSelf || "N/A"}</td>
                          <td className="p-2 font-medium text-purple-600 dark:text-purple-400">{row.futureDirection || "N/A"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {entry.callingDetails.emotionalTracker && (
                <div className="space-y-1.5">
                  <span className="text-[9px] font-bold text-neutral-400 uppercase block pl-1">Emotional Frequency Migration</span>
                  <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                    {entry.callingDetails.emotionalTracker.map((row, idx) => (
                      <div key={idx} className="bg-white dark:bg-[#0E1017] border border-gray-100 dark:border-neutral-850 p-2 rounded-xl text-center">
                        <span className="text-[10px] font-bold block text-neutral-800 dark:text-neutral-200">{row.emotion}</span>
                        <div className="flex gap-1 justify-center mt-1.5 text-[8px] font-mono">
                          <span className="bg-red-50 text-red-600 rounded px-1" title="Past">P: {row.pastFrequency}</span>
                          <span className="bg-green-50 text-green-600 rounded px-1" title="Present">N: {row.presentFrequency}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {entry.callingDetails.callingSignals && (
                <div className="p-3 bg-white dark:bg-neutral-950/60 rounded-xl border border-purple-100/10">
                  <span className="text-[9px] font-bold text-neutral-400 uppercase block">Subconscious Signals Observed</span>
                  <p className="mt-1 font-serif text-neutral-750 dark:text-neutral-200">"{entry.callingDetails.callingSignals}"</p>
                </div>
              )}
            </div>
          )}

          {/* D. Decision Matrix past render */}
          {entry.category === "Decision" && entry.decisionDetails && (
            <div className="p-4 bg-amber-50/10 dark:bg-amber-950/10 border border-amber-100/40 dark:border-amber-900/30 rounded-2xl space-y-4">
              <div className="text-[10px] font-bold text-amber-700 dark:text-amber-400 uppercase tracking-widest border-b border-amber-100/30 pb-1.5">
                Weighted Decisions Grid Comparison
              </div>

              {entry.decisionDetails.optionsComparison && (
                <div className="overflow-x-auto rounded-xl border border-gray-100 dark:border-neutral-850 bg-white dark:bg-[#0E1017]">
                  <table className="w-full border-collapse text-[11px] text-left">
                    <thead>
                      <tr className="bg-gray-50/50 dark:bg-neutral-900 font-bold border-b border-gray-100 dark:border-neutral-850">
                        <th className="p-2">Option</th>
                        <th className="p-2">Benefits</th>
                        <th className="p-2">Risks</th>
                        <th className="p-2">Long-Term Impact</th>
                        <th className="p-2">Intuitive Vibe</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-neutral-850">
                      {entry.decisionDetails.optionsComparison.map((row) => (
                        <tr key={row.id}>
                          <td className="p-2 font-bold text-neutral-800 dark:text-neutral-200 bg-gray-50/10">{row.option}</td>
                          <td className="p-2 text-emerald-600 dark:text-emerald-400">{row.benefits || "N/A"}</td>
                          <td className="p-2 text-rose-600 dark:text-rose-400">{row.risks || "N/A"}</td>
                          <td className="p-2 text-neutral-500">{row.longTermImpact || "N/A"}</td>
                          <td className="p-2 italic">{row.emotionalFeeling || "N/A"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {entry.decisionDetails.decisionHeatmap && (
                <div className="space-y-1.5">
                  <span className="text-[9px] font-bold text-neutral-400 uppercase block pl-1">Multi-factor Heatmap Rating Grid</span>
                  <div className="overflow-x-auto rounded-xl border border-gray-100 dark:border-neutral-850 bg-white dark:bg-[#0E1017]">
                    <table className="w-full table-fixed border-collapse text-[11px] text-center">
                      <thead>
                        <tr className="bg-gray-50/50 dark:bg-neutral-900 font-bold border-b border-gray-100 dark:border-neutral-850">
                          <th className="p-2 w-1/3 text-left pl-3">Factor</th>
                          <th className="p-2">Opt 1 Score</th>
                          <th className="p-2">Opt 2 Score</th>
                          <th className="p-2">Opt 3 Score</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100 dark:divide-neutral-850">
                        {entry.decisionDetails.decisionHeatmap.map((row, idx) => (
                          <tr key={idx}>
                            <td className="p-2 text-left pl-3 font-medium text-neutral-700 bg-gray-50/10">{row.factor}</td>
                            <td className="p-2 font-bold bg-emerald-500/10 text-emerald-700 dark:text-emerald-400">{row.option1Rating || 5} pts</td>
                            <td className="p-2 font-bold bg-blue-500/10 text-blue-700 dark:text-blue-400">{row.option2Rating || 5} pts</td>
                            <td className="p-2 font-bold bg-purple-500/10 text-purple-700 dark:text-purple-400">{row.option3Rating || 5} pts</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* E. Habit & Trigger Loops past render */}
          {entry.category === "Habit" && entry.habitDetails && (
            <div className="p-4 bg-teal-50/10 dark:bg-teal-950/10 border border-teal-100/40 dark:border-teal-900/30 rounded-2xl space-y-4">
              <div className="text-[10px] font-bold text-teal-700 dark:text-teal-400 uppercase tracking-widest border-b border-teal-100/30 pb-1.5">
                Habit Loops & Trigger Map
              </div>

              {entry.habitDetails.triggerAnalysis && (
                <div className="space-y-3 text-left">
                  {entry.habitDetails.triggerAnalysis.map((row) => (
                    <div key={row.id} className="bg-white dark:bg-[#0E1017] p-3 rounded-xl border border-gray-150 dark:border-neutral-850 flex flex-col md:flex-row md:items-center gap-3 relative">
                      <div className="flex-1">
                        <span className="text-[9px] uppercase font-bold text-neutral-400 block">Trigger Cue</span>
                        <div className="text-neutral-850 dark:text-neutral-100 font-bold">{row.trigger}</div>
                      </div>
                      <div className="flex-1">
                        <span className="text-[9px] uppercase font-bold text-neutral-400 block">Emotional Need</span>
                        <div className="text-neutral-700 dark:text-neutral-300 font-medium">{row.emotion}</div>
                      </div>
                      <div className="flex-1">
                        <span className="text-[9px] uppercase font-bold text-rose-500 block">Routine Action</span>
                        <div className="text-rose-700 dark:text-rose-400 font-bold">{row.actionTaken}</div>
                      </div>
                      <div className="flex-1">
                        <span className="text-[9px] uppercase font-bold text-emerald-500 block">Consequence / Outcome</span>
                        <div className="text-emerald-700 dark:text-emerald-400 font-bold">{row.result}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {entry.habitDetails.weeklyVisualization && (
                <div className="space-y-1.5 text-left">
                  <span className="text-[9px] font-bold text-neutral-400 uppercase block pl-1">Weekly Metric Snapshot</span>
                  <div className="grid grid-cols-2 sm:grid-cols-7 gap-2">
                    {entry.habitDetails.weeklyVisualization.map((row, idx) => (
                      <div key={idx} className="bg-white dark:bg-[#0E1017] p-2 rounded-xl text-center border border-gray-100 dark:border-neutral-850">
                        <span className="text-[10px] font-bold block text-neutral-500">{row.day.slice(0, 3)}</span>
                        <div className="text-[8px] font-mono font-bold mt-1.5 uppercase space-y-0.5">
                          <div className="text-emerald-600 block">E: {row.energy}</div>
                          <div className="text-blue-600 block">F: {row.focus}</div>
                          <div className="text-purple-600 block">M: {row.mood}</div>
                          <div className="text-amber-600 block">D: {row.discipline}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Duplicator details notifier */}
          <div className="flex items-center justify-between text-[10px] text-neutral-400 border-t border-gray-50 pt-3">
            <span>Entry ID: {entry.id.slice(0, 8)}...</span>
            <span className="font-mono bg-gray-50 dark:bg-neutral-850 px-2 py-0.5 rounded-full">Notion Layout Exporter Ready</span>
          </div>

        </div>
      )}
    </div>
  );
}
