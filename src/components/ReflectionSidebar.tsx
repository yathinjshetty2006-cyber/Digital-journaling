import { useState, useMemo, useRef, useEffect, useCallback } from "react";
import { JournalAudioNote, JournalEntry, ReadingSpeed } from "../types";
import {
  DEFAULT_DAILY_READING_GOAL_MINUTES,
  computeAllCategoryDailyReadingGoals,
  resolveEntryReadProgress,
} from "../utils";
import EntryCard from "./EntryCard";
import EntryFullScreenModal from "./EntryFullScreenModal";
import DateRangePicker from "./DateRangePicker";
import PrintableEntrySheet from "./PrintableEntrySheet";
import MoodTagDistribution from "./MoodTagDistribution";
import JournalingStreakTracker from "./JournalingStreakTracker";
import DailyWellnessGoalTracker from "./DailyWellnessGoalTracker";
import PdfExportModal from "./PdfExportModal";
import {
  CategoryFilter,
  DateRangeFilter,
  EMPTY_DATE_RANGE,
  EntrySortOrder,
  SentimentFilter,
  buildEntrySearchCorpus,
  extractAvailableTags,
  filterReflectionEntries,
  filterTagOptions,
  isDateRangeActive,
  normalizeTag,
  toLocalDateKey,
} from "../entrySearch";
import {
  ArrowDownWideNarrow,
  ArrowUpNarrowWide,
  Bookmark,
  BookOpen,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleDot,
  Download,
  FileJson,
  FileText,
  Plus,
  RotateCcw,
  Search,
  SearchX,
  Star,
  Tag,
  Target,
  X,
} from "lucide-react";
import { downloadAllJournalCsv, downloadJournalJson } from "../csvExport";

interface ReflectionSidebarProps {
  entries: JournalEntry[];
  onDelete: (id: string) => void;
  onDuplicate: (entry: JournalEntry) => void;
  onToggleFavorite?: (id: string) => void;
  onToggleReadLater?: (id: string) => void;
  onToggleReadStatus?: (id: string) => void;
  onSaveAudioNote?: (
    id: string,
    audioNote: JournalAudioNote | undefined
  ) => Promise<void> | void;
  onGenerateSummary?: (entry: JournalEntry) => Promise<void> | void;
  selectedTags?: string[];
  onSelectedTagsChange?: (tags: string[]) => void;
  dateRange?: DateRangeFilter;
  onDateRangeChange?: (range: DateRangeFilter) => void;
  dailyWellnessGoal?: number;
  dailyWellnessGoalFocus?: string;
  onUpdateDailyWellnessGoal?: (target: number, focus: string) => void;
  readingSpeed?: ReadingSpeed;
  dailyReadingGoalMinutes?: number;
  onExportDesign?: (entry: JournalEntry) => void;
}

const CATEGORY_OPTIONS: { value: CategoryFilter; label: string }[] = [
  { value: "ALL", label: "All" },
  { value: "Dream", label: "Dream" },
  { value: "Gratitude", label: "Gratitude" },
  { value: "SWOT", label: "SWOT" },
  { value: "Calling", label: "Calling" },
  { value: "Decision", label: "Decision" },
  { value: "Habit", label: "Habit" },
];

const SENTIMENT_OPTIONS: { value: SentimentFilter; label: string }[] = [
  { value: "ALL", label: "All Tones" },
  { value: "positive", label: "Positive" },
  { value: "neutral", label: "Neutral" },
  { value: "negative", label: "Negative" },
];

const SORT_OPTIONS: {
  value: EntrySortOrder;
  label: string;
  description: string;
}[] = [
  {
    value: "newest",
    label: "Newest First",
    description: "Latest reflections at top",
  },
  {
    value: "oldest",
    label: "Oldest First",
    description: "Historical entries first",
  },
  {
    value: "relevant",
    label: "Most Relevant",
    description: "Best match for search terms",
  },
];

export default function ReflectionSidebar({
  entries,
  onDelete,
  onDuplicate,
  onToggleFavorite,
  onToggleReadLater,
  onToggleReadStatus,
  onSaveAudioNote,
  onGenerateSummary,
  selectedTags: controlledSelectedTags,
  onSelectedTagsChange,
  dateRange: controlledDateRange,
  onDateRangeChange,
  dailyWellnessGoal = 1,
  dailyWellnessGoalFocus = "",
  onUpdateDailyWellnessGoal,
  readingSpeed = "average",
  dailyReadingGoalMinutes = DEFAULT_DAILY_READING_GOAL_MINUTES,
  onExportDesign,
}: ReflectionSidebarProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [internalSelectedTags, setInternalSelectedTags] = useState<string[]>([]);
  const selectedTags = controlledSelectedTags ?? internalSelectedTags;
  const setSelectedTags = (updater: string[] | ((prev: string[]) => string[])) => {
    const next = typeof updater === "function" ? updater(selectedTags) : updater;
    if (onSelectedTagsChange) {
      onSelectedTagsChange(next);
    } else {
      setInternalSelectedTags(next);
    }
  };
  const [selectedCategory, setSelectedCategory] = useState<CategoryFilter>("ALL");
  const [selectedSentiment, setSelectedSentiment] = useState<SentimentFilter>("ALL");
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [readLaterOnly, setReadLaterOnly] = useState(false);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [internalDateRange, setInternalDateRange] = useState<DateRangeFilter>(EMPTY_DATE_RANGE);
  const dateRange = controlledDateRange ?? internalDateRange;
  const setDateRange = (
    updater: DateRangeFilter | ((prev: DateRangeFilter) => DateRangeFilter)
  ) => {
    const next = typeof updater === "function" ? updater(dateRange) : updater;
    if (onDateRangeChange) {
      onDateRangeChange(next);
    } else {
      setInternalDateRange(next);
    }
  };
  const [sortOrder, setSortOrder] = useState<EntrySortOrder>("newest");

  const [isTagMenuOpen, setIsTagMenuOpen] = useState(false);
  const [isSortMenuOpen, setIsSortMenuOpen] = useState(false);
  const [tagMenuQuery, setTagMenuQuery] = useState("");
  const [tagStripQuery, setTagStripQuery] = useState("");
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [fullScreenEntryId, setFullScreenEntryId] = useState<string | null>(null);
  const [printPreviewEntry, setPrintPreviewEntry] = useState<JournalEntry | null>(
    null
  );
  const [isBatchPdfModalOpen, setIsBatchPdfModalOpen] = useState(false);
  const [customizePdfEntry, setCustomizePdfEntry] = useState<JournalEntry | null>(
    null
  );
  const [readingProgressById, setReadingProgressById] = useState<Record<string, number>>(() => {
    try {
      const saved = localStorage.getItem("entry_reading_progress");
      if (!saved) return {};
      const parsed = JSON.parse(saved);
      if (!parsed || typeof parsed !== "object") return {};
      const cleaned: Record<string, number> = {};
      for (const [id, val] of Object.entries(parsed)) {
        if (typeof val === "number" && Number.isFinite(val)) {
          cleaned[id] = Math.min(100, Math.max(0, Math.round(val)));
        }
      }
      return cleaned;
    } catch {
      return {};
    }
  });
  const [lastReadDateById, setLastReadDateById] = useState<Record<string, string>>(() => {
    try {
      const saved = localStorage.getItem("entry_last_read_dates");
      if (!saved) return {};
      const parsed = JSON.parse(saved);
      if (!parsed || typeof parsed !== "object") return {};
      const cleaned: Record<string, string> = {};
      for (const [id, val] of Object.entries(parsed)) {
        if (typeof val === "string" && /^\d{4}-\d{2}-\d{2}$/.test(val)) {
          cleaned[id] = val;
        }
      }
      return cleaned;
    } catch {
      return {};
    }
  });
  const [canScrollTagsLeft, setCanScrollTagsLeft] = useState(false);
  const [canScrollTagsRight, setCanScrollTagsRight] = useState(false);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const tagStripInputRef = useRef<HTMLInputElement>(null);
  const tagMenuContainerRef = useRef<HTMLDivElement>(null);
  const sortMenuContainerRef = useRef<HTMLDivElement>(null);
  const tagScrollRowRef = useRef<HTMLDivElement>(null);

  const handlePrintEntry = (selected: JournalEntry) => {
    setPrintPreviewEntry(selected);
  };

  useEffect(() => {
    try {
      localStorage.setItem("entry_reading_progress", JSON.stringify(readingProgressById));
    } catch {
      // Ignore storage quota or private browsing errors
    }
  }, [readingProgressById]);

  useEffect(() => {
    try {
      localStorage.setItem("entry_last_read_dates", JSON.stringify(lastReadDateById));
    } catch {
      // Ignore storage quota or private browsing errors
    }
  }, [lastReadDateById]);

  const handleReadingProgressChange = useCallback(
    (entryId: string, progressPercent: number) => {
      const clamped = Math.min(100, Math.max(0, Math.round(progressPercent)));
      setReadingProgressById((prev) => {
        if (prev[entryId] === clamped) return prev;
        return { ...prev, [entryId]: clamped };
      });
      if (clamped > 0) {
        const todayKey = toLocalDateKey(new Date());
        setLastReadDateById((prev) => {
          if (prev[entryId] === todayKey) return prev;
          return { ...prev, [entryId]: todayKey };
        });
      }
    },
    []
  );

  const handleToggleReadStatusWithProgress = useCallback(
    (entryId: string) => {
      const target = entries.find((e) => e.id === entryId);
      const nextIsRead = target ? !target.isRead : true;
      setReadingProgressById((prev) => ({
        ...prev,
        [entryId]: nextIsRead ? 100 : 0,
      }));
      setLastReadDateById((prev) => {
        if (nextIsRead) {
          const todayKey = toLocalDateKey(new Date());
          if (prev[entryId] === todayKey) return prev;
          return { ...prev, [entryId]: todayKey };
        }
        if (!(entryId in prev)) return prev;
        const next = { ...prev };
        delete next[entryId];
        return next;
      });
      onToggleReadStatus?.(entryId);
    },
    [entries, onToggleReadStatus]
  );

  const categoryDailyReadingGoals = useMemo(
    () =>
      computeAllCategoryDailyReadingGoals(entries, dailyReadingGoalMinutes, {
        readingProgressById,
        lastReadDateById,
        readingSpeed,
        referenceDate: new Date(nowMs),
      }),
    [entries, dailyReadingGoalMinutes, readingProgressById, lastReadDateById, readingSpeed, nowMs]
  );

  // Refresh relative timestamps once per minute so "Just now" -> "1m ago" stays current
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  // Isolate @media print to the dedicated single-entry modal whenever it is open
  useEffect(() => {
    if (!printPreviewEntry) {
      document.body.classList.remove("printing-single-entry");
      return;
    }

    document.body.classList.add("printing-single-entry");
    return () => {
      document.body.classList.remove("printing-single-entry");
    };
  }, [printPreviewEntry]);

  // Close multi-select tag popover on outside click or Escape key
  useEffect(() => {
    if (!isTagMenuOpen) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (
        tagMenuContainerRef.current &&
        !tagMenuContainerRef.current.contains(event.target as Node)
      ) {
        setIsTagMenuOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsTagMenuOpen(false);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isTagMenuOpen]);

  // Close sort dropdown on outside click or Escape key
  useEffect(() => {
    if (!isSortMenuOpen) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (
        sortMenuContainerRef.current &&
        !sortMenuContainerRef.current.contains(event.target as Node)
      ) {
        setIsSortMenuOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsSortMenuOpen(false);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isSortMenuOpen]);

  // Pre-index all entries for instant full-text search across content, summaries, tags, & module details
  const corpusById = useMemo(() => {
    const map = new Map<string, string>();
    for (const entry of entries) {
      map.set(entry.id, buildEntrySearchCorpus(entry));
    }
    return map;
  }, [entries]);

  // Aggregate unique normalized mood tags with occurrence counts
  const availableTags = useMemo(
    () => extractAvailableTags(entries, selectedTags),
    [entries, selectedTags]
  );

  // Filter tags shown inside the multi-select tag popover when internal tag filter query is typed
  const visibleMenuTags = useMemo(
    () => filterTagOptions(availableTags, tagMenuQuery),
    [availableTags, tagMenuQuery]
  );

  // Filter tags shown inside the sidebar mood tags section via quick-search input
  const visibleStripTags = useMemo(
    () => filterTagOptions(availableTags, tagStripQuery),
    [availableTags, tagStripQuery]
  );

  const favoriteCount = useMemo(
    () => entries.filter((entry) => Boolean(entry.favorite)).length,
    [entries]
  );
  const readLaterCount = useMemo(
    () => entries.filter((entry) => Boolean(entry.readLater)).length,
    [entries]
  );
  const unreadCount = useMemo(
    () => entries.filter((entry) => entry.isRead !== true).length,
    [entries]
  );

  // Compute filtered & chronologically sorted reflection entries (pinned favorites & Read Later entries ordered first)
  const filteredEntries = useMemo(
    () =>
      filterReflectionEntries(entries, corpusById, {
        searchQuery,
        selectedTags,
        selectedCategory,
        selectedSentiment,
        favoritesOnly,
        readLaterOnly,
        unreadOnly,
        dateRange,
        sortOrder,
      }),
    [entries, corpusById, searchQuery, selectedTags, selectedCategory, selectedSentiment, favoritesOnly, readLaterOnly, unreadOnly, dateRange, sortOrder]
  );

  // Resolve active full-screen entry and its position inside the visible filtered list
  const fullScreenIndex = useMemo(() => {
    if (!fullScreenEntryId) return -1;
    return filteredEntries.findIndex((e) => e.id === fullScreenEntryId);
  }, [filteredEntries, fullScreenEntryId]);

  const fullScreenEntry = useMemo(() => {
    if (!fullScreenEntryId) return null;
    if (fullScreenIndex >= 0) return filteredEntries[fullScreenIndex];
    return entries.find((e) => e.id === fullScreenEntryId) ?? null;
  }, [entries, filteredEntries, fullScreenEntryId, fullScreenIndex]);

  const hasActiveFilters =
    searchQuery.trim().length > 0 ||
    selectedTags.length > 0 ||
    selectedCategory !== "ALL" ||
    selectedSentiment !== "ALL" ||
    favoritesOnly ||
    readLaterOnly ||
    unreadOnly ||
    isDateRangeActive(dateRange);

  const handleToggleTag = (rawTag: string) => {
    const canonical = normalizeTag(rawTag);
    if (!canonical) return;
    setSelectedTags((prev) =>
      prev.includes(canonical)
        ? prev.filter((t) => t !== canonical)
        : [...prev, canonical]
    );
  };

  const handleResetAllFilters = () => {
    setSearchQuery("");
    setSelectedTags([]);
    setSelectedCategory("ALL");
    setSelectedSentiment("ALL");
    setFavoritesOnly(false);
    setReadLaterOnly(false);
    setUnreadOnly(false);
    setDateRange(EMPTY_DATE_RANGE);
    setSortOrder("newest");
    setTagMenuQuery("");
    setTagStripQuery("");
  };

  const handleClearSearchInput = () => {
    setSearchQuery("");
    searchInputRef.current?.focus();
  };

  // Optional '/' keyboard shortcut to focus the top full-text search field
  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if (
        event.key === "/" &&
        document.activeElement?.tagName !== "INPUT" &&
        document.activeElement?.tagName !== "TEXTAREA" &&
        document.activeElement?.tagName !== "SELECT"
      ) {
        event.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, []);

  const updateTagScrollButtons = () => {
    const el = tagScrollRowRef.current;
    if (!el) return;
    setCanScrollTagsLeft(el.scrollLeft > 4);
    setCanScrollTagsRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  };

  useEffect(() => {
    updateTagScrollButtons();
    const el = tagScrollRowRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => updateTagScrollButtons());
    observer.observe(el);
    return () => observer.disconnect();
  }, [availableTags.length, visibleStripTags.length, tagStripQuery, selectedTags.length]);

  const scrollTagStrip = (direction: "left" | "right") => {
    const el = tagScrollRowRef.current;
    if (!el) return;
    el.scrollBy({
      left: direction === "left" ? -180 : 180,
      behavior: "smooth",
    });
  };

  const activeSingleDayKey =
    dateRange.preset === "CUSTOM" &&
    dateRange.startDate &&
    dateRange.startDate === dateRange.endDate
      ? dateRange.startDate
      : null;

  const handleToggleStreakDate = (dateKey: string) => {
    if (activeSingleDayKey === dateKey) {
      setDateRange(EMPTY_DATE_RANGE);
    } else {
      setDateRange({
        preset: "CUSTOM",
        startDate: dateKey,
        endDate: dateKey,
      });
    }
  };

  return (
    <div className="lg:col-span-5 space-y-4">
      {/* Top Full-Text Search Bar across content, summary, mood tags, and entry details */}
      <div role="search" aria-label="Search journal entries across content, summary, mood tags, and details" className="relative">
        <label htmlFor="reflection-filter-input" className="sr-only">
          Search journal entries in real time across content, summary, mood tags, or entry details
        </label>
        <Search
          aria-hidden="true"
          className="w-4 h-4 text-emerald-600/80 dark:text-emerald-400/80 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
        />
        <input
          id="reflection-filter-input"
          ref={searchInputRef}
          type="search"
          name="reflectionFilter"
          data-testid="reflection-filter-input"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape" && searchQuery) {
              e.stopPropagation();
              setSearchQuery("");
            }
          }}
          aria-label="Search journal entries by content, summary, mood tags, or entry details"
          placeholder="Search content, summary, mood tags, or details (press /)..."
          title="Real-time full-text search across entry content, summaries, mood tags, titles, and module details"
          className="w-full h-11 pl-10 pr-20 bg-white dark:bg-[#0E1017] text-neutral-800 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 text-xs font-medium rounded-2xl border border-gray-200/80 dark:border-neutral-800 shadow-xs focus:outline-none focus:border-emerald-500/60 focus:ring-2 focus:ring-emerald-500/20 transition-all [&::-webkit-search-cancel-button]:hidden"
        />
        {searchQuery.length > 0 ? (
          <button
            type="button"
            onClick={handleClearSearchInput}
            aria-label="Clear search query"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-neutral-500 hover:text-neutral-800 dark:text-neutral-400 dark:hover:text-neutral-100 bg-gray-100 dark:bg-neutral-800 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-3 h-3" />
            <span>Clear</span>
          </button>
        ) : (
          <kbd className="hidden sm:inline-flex items-center justify-center px-1.5 py-0.5 text-[10px] font-mono text-neutral-400 dark:text-neutral-500 bg-gray-50 dark:bg-neutral-900 border border-gray-200 dark:border-neutral-800 rounded-md absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none">
            /
          </kbd>
        )}
      </div>

      {/* Daily Wellness Goal Progress Tracker & Editable Target Input */}
      <DailyWellnessGoalTracker
        entries={entries}
        goalTarget={dailyWellnessGoal}
        goalFocus={dailyWellnessGoalFocus}
        onUpdateGoal={(target, focus) => {
          onUpdateDailyWellnessGoal?.(target, focus);
        }}
      />

      {/* Consecutive Journaling Streak Tracker & Motivational Badge */}
      <JournalingStreakTracker
        entries={entries}
        activeDateKey={activeSingleDayKey}
        onSelectDate={handleToggleStreakDate}
      />

      {/* Top Date Range & Time Frame Picker */}
      <DateRangePicker
        value={dateRange}
        onChange={setDateRange}
        entries={entries}
        matchedCount={filteredEntries.length}
      />

      {/* Sidebar Header & Tabular Result Counter */}
      <div className="flex justify-between items-center gap-3 pl-1 border-b border-gray-100 dark:border-neutral-800 pb-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <h2 className="text-xs font-semibold text-neutral-700 dark:text-neutral-200 tracking-tight truncate">
            Notebook Reflection Cards
          </h2>
          <span
            aria-live="polite"
            className="text-[11px] font-mono tabular-nums text-neutral-400 dark:text-neutral-500 whitespace-nowrap shrink-0"
          >
            {hasActiveFilters
              ? `Showing ${filteredEntries.length} of ${entries.length}`
              : `${entries.length}`}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleResetAllFilters}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400 hover:text-emerald-700 dark:hover:text-emerald-300 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40 rounded-md px-1.5 py-0.5"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset</span>
            </button>
          )}

          <div className="flex items-center gap-0.5 border-l border-neutral-200 dark:border-neutral-800 pl-1.5 ml-0.5">
            <button
              type="button"
              onClick={() =>
                downloadJournalJson(
                  filteredEntries.length > 0 && hasActiveFilters ? filteredEntries : entries
                )
              }
              title="Export journal entries as a JSON file for local archival"
              aria-label="Export journal entries as JSON file"
              className="p-1 rounded-lg text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-900 transition-colors cursor-pointer"
            >
              <FileJson className="w-3.5 h-3.5 text-amber-500/80" />
            </button>
            <button
              type="button"
              onClick={() =>
                downloadAllJournalCsv(
                  filteredEntries.length > 0 && hasActiveFilters ? filteredEntries : entries
                )
              }
              title="Export journal entries as a CSV file"
              aria-label="Export journal entries as CSV file"
              className="p-1 rounded-lg text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-900 transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-emerald-600/80 dark:text-emerald-400/80" />
            </button>
            <button
              type="button"
              data-testid="sidebar-export-pdf-button"
              onClick={() => setIsBatchPdfModalOpen(true)}
              title="Export journal entries in PDF format with custom styling options"
              aria-label="Export journal entries as styled PDF"
              className="p-1 rounded-lg text-neutral-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-neutral-100 dark:hover:bg-neutral-900 transition-colors cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5 text-indigo-500/85 dark:text-indigo-400/85" />
            </button>
          </div>
        </div>
      </div>

      {/* Multi-Faceted Filter Toolbar */}
      <div className="bg-white dark:bg-[#0E1017] rounded-2xl p-3.5 border border-gray-100 dark:border-neutral-800/80 space-y-3">
        {/* Sorting Dropdown: Newest First / Oldest First / Most Relevant */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-gray-100 dark:border-neutral-800/70">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-[11px] font-medium text-neutral-500 dark:text-neutral-400 whitespace-nowrap">
              Sort by
            </span>
            {sortOrder === "relevant" && !searchQuery.trim() && (
              <span className="text-[10px] text-neutral-400 dark:text-neutral-500 truncate">
                Enter search terms to rank
              </span>
            )}
          </div>

          <div ref={sortMenuContainerRef} className="relative shrink-0">
            {(() => {
              const activeSortOption =
                SORT_OPTIONS.find((opt) => opt.value === sortOrder) ??
                SORT_OPTIONS[0];
              const ActiveSortIcon =
                sortOrder === "oldest"
                  ? ArrowUpNarrowWide
                  : sortOrder === "relevant"
                  ? Target
                  : ArrowDownWideNarrow;

              return (
                <>
                  <button
                    type="button"
                    data-testid="entry-sort-dropdown"
                    onClick={() => setIsSortMenuOpen((prev) => !prev)}
                    aria-haspopup="listbox"
                    aria-expanded={isSortMenuOpen}
                    aria-label={`Sort journal entries: ${activeSortOption.label}`}
                    title="Order journal entries by Newest First, Oldest First, or Most Relevant"
                    className={`h-8 px-2.5 rounded-xl border text-[11px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40 ${
                      isSortMenuOpen || sortOrder === "relevant"
                        ? "bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 font-semibold"
                        : "bg-gray-50 dark:bg-neutral-900 border-gray-100 dark:border-neutral-800 text-neutral-700 dark:text-neutral-200 hover:border-gray-200 dark:hover:border-neutral-700"
                    }`}
                  >
                    <ActiveSortIcon
                      className="w-3.5 h-3.5 shrink-0 text-emerald-600 dark:text-emerald-400"
                      aria-hidden="true"
                    />
                    <span>{activeSortOption.label}</span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 opacity-70 transition-transform duration-150 ${
                        isSortMenuOpen ? "rotate-180" : ""
                      }`}
                      aria-hidden="true"
                    />
                  </button>

                  {isSortMenuOpen && (
                    <div
                      role="listbox"
                      aria-label="Sort journal entries by"
                      data-testid="entry-sort-menu"
                      className="absolute right-0 top-full mt-1.5 w-60 z-30 bg-white dark:bg-[#12151E] border border-gray-200 dark:border-neutral-800 rounded-2xl shadow-xl p-1.5 space-y-0.5 text-left"
                    >
                      {SORT_OPTIONS.map((option) => {
                        const isSelected = sortOrder === option.value;
                        const OptionIcon =
                          option.value === "oldest"
                            ? ArrowUpNarrowWide
                            : option.value === "relevant"
                            ? Target
                            : ArrowDownWideNarrow;

                        return (
                          <button
                            key={option.value}
                            type="button"
                            role="option"
                            aria-selected={isSelected}
                            data-testid={`sort-option-${option.value}`}
                            onClick={() => {
                              setSortOrder(option.value);
                              setIsSortMenuOpen(false);
                            }}
                            className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-left transition-colors cursor-pointer ${
                              isSelected
                                ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200"
                                : "text-neutral-700 dark:text-neutral-300 hover:bg-gray-50 dark:hover:bg-neutral-900"
                            }`}
                          >
                            <span className="flex items-start gap-2 min-w-0">
                              <OptionIcon
                                className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${
                                  isSelected
                                    ? "text-emerald-600 dark:text-emerald-400"
                                    : "text-neutral-400 dark:text-neutral-500"
                                }`}
                                aria-hidden="true"
                              />
                              <span className="min-w-0">
                                <span className="block text-xs font-semibold leading-tight">
                                  {option.label}
                                </span>
                                <span className="block text-[10px] text-neutral-400 dark:text-neutral-500 leading-snug mt-0.5">
                                  {option.value === "relevant" && !searchQuery.trim()
                                    ? "Ranks matches once you search"
                                    : option.description}
                                </span>
                              </span>
                            </span>
                            {isSelected && (
                              <Check
                                className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 stroke-[2.5]"
                                aria-hidden="true"
                              />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </>
              );
            })()}
          </div>
        </div>

        {/* Row 1: Starred & Read Later Quick Filters + Multi-Select Mood Tag Filter Popover */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            <span className="text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
              Refine
            </span>
            <button
              type="button"
              data-testid="sidebar-favorites-filter"
              data-preserve-sentiment="true"
              aria-pressed={favoritesOnly}
              onClick={() => setFavoritesOnly((prev) => !prev)}
              title={
                favoritesOnly
                  ? "Show all reflection entries"
                  : "Show only starred & pinned reflection entries"
              }
              className={`h-7 px-2.5 rounded-lg border text-[11px] font-medium inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/50 ${
                favoritesOnly
                  ? "bg-amber-50 dark:bg-amber-950/35 border-amber-300 dark:border-amber-700 text-amber-700 dark:text-amber-300 font-semibold"
                  : "bg-gray-50 dark:bg-neutral-900 border-gray-100 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300 hover:border-amber-300/70 hover:text-amber-600 dark:hover:text-amber-400"
              }`}
            >
              <Star
                className={`w-3 h-3 shrink-0 ${
                  favoritesOnly || favoriteCount > 0
                    ? "fill-amber-400 text-amber-500"
                    : "text-neutral-400"
                }`}
              />
              <span>Starred</span>
              <span className="font-mono tabular-nums text-[10px] opacity-80">
                ({favoriteCount})
              </span>
            </button>

            <button
              type="button"
              data-testid="sidebar-read-later-filter"
              data-preserve-sentiment="true"
              aria-pressed={readLaterOnly}
              onClick={() => setReadLaterOnly((prev) => !prev)}
              title={
                readLaterOnly
                  ? "Show all reflection entries"
                  : "Show only entries bookmarked for Read Later"
              }
              className={`h-7 px-2.5 rounded-lg border text-[11px] font-medium inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400/50 ${
                readLaterOnly
                  ? "bg-indigo-50 dark:bg-indigo-950/35 border-indigo-300 dark:border-indigo-700 text-indigo-700 dark:text-indigo-300 font-semibold"
                  : "bg-gray-50 dark:bg-neutral-900 border-gray-100 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300 hover:border-indigo-300/70 hover:text-indigo-600 dark:hover:text-indigo-400"
              }`}
            >
              <Bookmark
                className={`w-3 h-3 shrink-0 ${
                  readLaterOnly || readLaterCount > 0
                    ? "fill-indigo-500 text-indigo-600 dark:fill-indigo-400 dark:text-indigo-400"
                    : "text-neutral-400"
                }`}
              />
              <span>Read Later</span>
              <span className="font-mono tabular-nums text-[10px] opacity-80">
                ({readLaterCount})
              </span>
            </button>

            <button
              type="button"
              data-testid="sidebar-unread-filter"
              data-preserve-sentiment="true"
              aria-pressed={unreadOnly}
              onClick={() => setUnreadOnly((prev) => !prev)}
              title={
                unreadOnly
                  ? "Show both read and unread reflection entries"
                  : "Show only unread reflection entries"
              }
              className={`h-7 px-2.5 rounded-lg border text-[11px] font-medium inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/50 ${
                unreadOnly
                  ? "bg-sky-50 dark:bg-sky-950/35 border-sky-300 dark:border-sky-700 text-sky-700 dark:text-sky-300 font-semibold"
                  : "bg-gray-50 dark:bg-neutral-900 border-gray-100 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300 hover:border-sky-300/70 hover:text-sky-600 dark:hover:text-sky-400"
              }`}
            >
              <CircleDot
                className={`w-3 h-3 shrink-0 ${
                  unreadOnly || unreadCount > 0
                    ? "text-sky-600 dark:text-sky-400"
                    : "text-neutral-400"
                }`}
                aria-hidden="true"
              />
              <span>View Only Unread</span>
              <span className="font-mono tabular-nums text-[10px] opacity-80">
                ({unreadCount})
              </span>
            </button>
          </div>

          {/* Multi-Select Mood Tag Filter Popover */}
          <div ref={tagMenuContainerRef} className="relative shrink-0">
            <button
              type="button"
              onClick={() => setIsTagMenuOpen((prev) => !prev)}
              aria-expanded={isTagMenuOpen}
              aria-haspopup="listbox"
              aria-label="Multi-select filter menu for mood tags (#happy, #reflective, #tired)"
              title="Filter entries by specific mood tags, such as #happy, #reflective, or #tired"
              className={`h-9 px-3 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40 ${
                selectedTags.length > 0 || isTagMenuOpen
                  ? "bg-emerald-50 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 font-semibold"
                  : "bg-gray-50 dark:bg-neutral-900 border-gray-100 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-neutral-100"
              }`}
            >
              <Tag className="w-3.5 h-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span>Mood Tags</span>
              {selectedTags.length > 0 && (
                <span className="font-mono tabular-nums text-[10px] font-bold px-1.5 py-0.2 rounded-full bg-emerald-600 text-white dark:bg-emerald-500 dark:text-neutral-950">
                  {selectedTags.length}
                </span>
              )}
              <ChevronDown
                className={`w-3.5 h-3.5 opacity-70 transition-transform duration-150 ${
                  isTagMenuOpen ? "rotate-180" : ""
                }`}
              />
            </button>

            {isTagMenuOpen && (
              <div
                role="listbox"
                aria-multiselectable="true"
                aria-label="Filter by mood tags such as #happy, #reflective, or #tired"
                className="absolute right-0 top-full mt-2 w-72 sm:w-80 z-30 bg-white dark:bg-[#12151E] border border-gray-200 dark:border-neutral-800 rounded-2xl shadow-xl p-3 space-y-3 text-left"
              >
                {/* Menu Header with Multi-Select Actions */}
                <div className="flex items-center justify-between pb-2 border-b border-gray-100 dark:border-neutral-800">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Tag className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-100">
                      Filter by Mood Tags
                    </span>
                    {selectedTags.length > 0 && (
                      <span className="text-[10px] font-mono font-bold text-emerald-600 dark:text-emerald-400">
                        ({selectedTags.length} selected)
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2 text-[11px]">
                    {selectedTags.length > 0 ? (
                      <button
                        type="button"
                        onClick={() => setSelectedTags([])}
                        className="text-neutral-500 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer font-medium"
                      >
                        Clear
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedTags(visibleMenuTags.map((t) => t.tag))
                        }
                        className="text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer font-medium"
                      >
                        Select all
                      </button>
                    )}
                  </div>
                </div>

                {/* Popular / Suggested Mood Presets: #happy, #reflective, #tired */}
                <div className="space-y-1.5">
                  <span className="text-[10px] uppercase font-bold text-neutral-400 dark:text-neutral-500 tracking-wider block">
                    Common Moods:
                  </span>
                  <div className="flex flex-wrap items-center gap-1">
                    {["#happy", "#reflective", "#tired", "#calm", "#grateful", "#focused"].map(
                      (presetTag) => {
                        const isPresetActive = selectedTags.includes(presetTag);
                        return (
                          <button
                            key={presetTag}
                            type="button"
                            onClick={() => handleToggleTag(presetTag)}
                            className={`px-2 py-0.5 rounded-lg text-[11px] font-mono transition-all cursor-pointer whitespace-nowrap ${
                              isPresetActive
                                ? "bg-emerald-600 text-white font-semibold shadow-2xs"
                                : "bg-gray-100 dark:bg-neutral-850 text-neutral-600 dark:text-neutral-400 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-gray-200/70 dark:hover:bg-neutral-800"
                            }`}
                          >
                            {presetTag}
                          </button>
                        );
                      }
                    )}
                  </div>
                </div>

                {/* Tag Search / Add Field */}
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={tagMenuQuery}
                    onChange={(e) => setTagMenuQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && tagMenuQuery.trim()) {
                        e.preventDefault();
                        handleToggleTag(tagMenuQuery);
                        setTagMenuQuery("");
                      }
                    }}
                    placeholder="Search or add mood tags (e.g. #happy)..."
                    aria-label="Search or add mood tags"
                    className="w-full h-8 pl-8 pr-7 bg-gray-50 dark:bg-neutral-900 text-neutral-800 dark:text-neutral-100 placeholder:text-neutral-400 text-xs rounded-xl border border-gray-200 dark:border-neutral-800 focus:outline-none focus:border-emerald-500/50"
                  />
                  {tagMenuQuery && (
                    <button
                      type="button"
                      onClick={() => setTagMenuQuery("")}
                      aria-label="Clear tag search input"
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>

                {/* Option to toggle custom typed tag if not already in list */}
                {tagMenuQuery.trim() &&
                  !visibleMenuTags.some(
                    (t) => t.tag.toLowerCase() === normalizeTag(tagMenuQuery)
                  ) && (
                    <button
                      type="button"
                      onClick={() => {
                        handleToggleTag(tagMenuQuery);
                        setTagMenuQuery("");
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium text-emerald-700 dark:text-emerald-400 bg-emerald-50/80 dark:bg-emerald-950/30 hover:bg-emerald-100/70 border border-dashed border-emerald-300 dark:border-emerald-800 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5 shrink-0" />
                      <span>Filter by "{normalizeTag(tagMenuQuery)}"</span>
                    </button>
                  )}

                {/* Multi-Select Tags Scrollable Checkbox List */}
                <div className="max-h-52 overflow-y-auto space-y-1 pr-1">
                  {visibleMenuTags.map(({ tag, count }) => {
                    const isChecked = selectedTags.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        role="checkbox"
                        aria-checked={isChecked}
                        onClick={() => handleToggleTag(tag)}
                        className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl text-xs transition-colors cursor-pointer text-left ${
                          isChecked
                            ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 font-medium border border-emerald-200/80 dark:border-emerald-800/80"
                            : "text-neutral-700 dark:text-neutral-300 hover:bg-gray-50 dark:hover:bg-neutral-900 border border-transparent"
                        }`}
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <span
                            className={`w-4 h-4 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                              isChecked
                                ? "bg-emerald-600 border-emerald-600 text-white"
                                : "border-gray-300 dark:border-neutral-700 bg-white dark:bg-neutral-900"
                            }`}
                          >
                            {isChecked && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                          </span>
                          <span className="font-mono text-xs truncate">{tag}</span>
                        </span>
                        <span className="font-mono tabular-nums text-[10px] text-neutral-400 dark:text-neutral-500 shrink-0">
                          {count} {count === 1 ? "entry" : "entries"}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Footer with matched counter and Done button */}
                <div className="flex items-center justify-between pt-2 border-t border-gray-100 dark:border-neutral-800 text-[11px]">
                  <span className="text-neutral-500 dark:text-neutral-400 font-mono tabular-nums">
                    {filteredEntries.length} {filteredEntries.length === 1 ? "entry" : "entries"} matched
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsTagMenuOpen(false)}
                    className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-medium text-xs transition-colors cursor-pointer"
                  >
                    Done
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Row 2: Category Quick Filters */}
        <div
          role="group"
          aria-label="Filter by reflection category"
          className="flex flex-wrap items-center gap-1"
        >
          {CATEGORY_OPTIONS.map((option) => {
            const isActive = selectedCategory === option.value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => setSelectedCategory(option.value)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40 ${
                  isActive
                    ? "bg-emerald-600 text-white shadow-2xs"
                    : "bg-gray-50 dark:bg-neutral-900 text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100"
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>

        {/* Row 3: Sentiment Segmented Filter */}
        <div
          role="group"
          aria-label="Filter by emotional sentiment"
          className="grid grid-cols-4 gap-1 p-1 bg-gray-50 dark:bg-neutral-900 rounded-xl"
        >
          {SENTIMENT_OPTIONS.map((option) => {
            const isActive = selectedSentiment === option.value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => setSelectedSentiment(option.value)}
                className={`px-2 py-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap truncate focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40 ${
                  isActive
                    ? "bg-white dark:bg-[#0E1017] text-neutral-900 dark:text-neutral-100 shadow-2xs border border-gray-200/70 dark:border-neutral-800"
                    : "text-neutral-500 dark:text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-200"
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>

        {/* Row 4: Horizontal Scrolling Multi-Select Mood Tag Filters with Quick Search */}
        <div
          data-testid="mood-tags-section"
          className="pt-2 border-t border-gray-100 dark:border-neutral-800/70 space-y-2"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-[11px] font-medium text-neutral-500 dark:text-neutral-400 whitespace-nowrap">
                Mood tags
              </span>
              {selectedTags.length > 0 && (
                <>
                  <span className="text-[10px] font-mono tabular-nums font-semibold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                    {selectedTags.length} selected
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedTags([])}
                    className="text-[11px] font-medium text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 hover:underline cursor-pointer whitespace-nowrap"
                  >
                    Clear all
                  </button>
                </>
              )}
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => scrollTagStrip("left")}
                disabled={!canScrollTagsLeft}
                aria-label="Scroll mood tag filters left"
                className="p-1 rounded-md text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 hover:bg-gray-100 dark:hover:bg-neutral-800 disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => scrollTagStrip("right")}
                disabled={!canScrollTagsRight}
                aria-label="Scroll mood tag filters right"
                className="p-1 rounded-md text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 hover:bg-gray-100 dark:hover:bg-neutral-800 disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Quick-Search Filter Input inside Mood Tags section */}
          <div className="relative">
            <label htmlFor="mood-tag-quick-search" className="sr-only">
              Quick-search mood tags
            </label>
            <Search
              aria-hidden="true"
              className="w-3 h-3 text-neutral-400 dark:text-neutral-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
            />
            <input
              id="mood-tag-quick-search"
              ref={tagStripInputRef}
              type="search"
              data-testid="mood-tag-quick-search"
              value={tagStripQuery}
              onChange={(e) => setTagStripQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape" && tagStripQuery) {
                  e.stopPropagation();
                  setTagStripQuery("");
                }
              }}
              aria-label="Quick-search mood tags"
              placeholder="Find mood tag (e.g. calm, #lucid)..."
              className="w-full h-7 pl-7 pr-16 bg-gray-50/90 dark:bg-neutral-900/90 text-neutral-800 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 text-[11px] rounded-lg border border-gray-200/80 dark:border-neutral-800 focus:outline-none focus:border-emerald-500/50 focus:ring-1 focus:ring-emerald-500/20 transition-colors [&::-webkit-search-cancel-button]:hidden"
            />
            {tagStripQuery.trim().length > 0 && (
              <div className="absolute right-1.5 top-1/2 -translate-y-1/2 flex items-center gap-1">
                <span
                  data-testid="mood-tag-quick-search-count"
                  className="text-[10px] font-mono tabular-nums text-neutral-400 dark:text-neutral-500 pointer-events-none"
                >
                  {visibleStripTags.length}/{availableTags.length}
                </span>
                <button
                  type="button"
                  data-testid="mood-tag-quick-search-clear"
                  onClick={() => {
                    setTagStripQuery("");
                    tagStripInputRef.current?.focus();
                  }}
                  aria-label="Clear mood tag filter"
                  className="p-0.5 rounded text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 hover:bg-gray-200/60 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            )}
          </div>

          <div
            ref={tagScrollRowRef}
            onScroll={updateTagScrollButtons}
            role="group"
            aria-label="Horizontal mood tag multi-select filters"
            data-testid="mood-tag-scroll-row"
            className="flex items-center gap-1.5 overflow-x-auto no-scrollbar scroll-smooth pb-0.5"
          >
            {!tagStripQuery.trim() && (
              <button
                type="button"
                onClick={() => setSelectedTags([])}
                aria-pressed={selectedTags.length === 0}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40 ${
                  selectedTags.length === 0
                    ? "bg-emerald-600 text-white font-semibold shadow-2xs"
                    : "bg-gray-50 dark:bg-neutral-900 border border-gray-200/80 dark:border-neutral-800 text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100"
                }`}
              >
                <span>All Moods</span>
              </button>
            )}

            {visibleStripTags.length === 0 ? (
              <div
                data-testid="mood-tag-quick-search-empty"
                className="flex items-center gap-2 py-1 px-1 text-[11px] text-neutral-400 dark:text-neutral-500 whitespace-nowrap"
              >
                <span>
                  {availableTags.length === 0
                    ? "No mood tags added to entries yet."
                    : `No mood tags match "${tagStripQuery.trim()}".`}
                </span>
                {tagStripQuery.trim() && (
                  <button
                    type="button"
                    onClick={() => {
                      setTagStripQuery("");
                      tagStripInputRef.current?.focus();
                    }}
                    className="text-emerald-600 dark:text-emerald-400 hover:underline font-medium cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>
            ) : (
              visibleStripTags.map(({ tag, count }) => {
                const isSelected = selectedTags.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    data-testid="mood-tag-strip-item"
                    onClick={() => handleToggleTag(tag)}
                    aria-pressed={isSelected}
                    title={
                      isSelected
                        ? `Remove ${tag} from mood filters`
                        : `Add ${tag} to mood filters`
                    }
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-mono transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40 ${
                      isSelected
                        ? "bg-emerald-600 text-white font-semibold shadow-2xs"
                        : "bg-gray-50 dark:bg-neutral-900 border border-gray-200/80 dark:border-neutral-800 text-neutral-600 dark:text-neutral-400 hover:border-emerald-300 dark:hover:border-emerald-700 hover:text-emerald-700 dark:hover:text-emerald-300"
                    }`}
                  >
                    {isSelected && <Check className="w-3 h-3 shrink-0 stroke-[2.75]" />}
                    <span>{tag}</span>
                    {count > 0 && (
                      <span
                        className={`font-mono tabular-nums text-[10px] ${
                          isSelected
                            ? "opacity-90"
                            : "text-neutral-400 dark:text-neutral-500"
                        }`}
                      >
                        {count}
                      </span>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Mood Tag Distribution Visualization for Currently Visible Entries */}
      <MoodTagDistribution
        entries={filteredEntries}
        selectedTags={selectedTags}
        onToggleTag={handleToggleTag}
        onClearTags={() => setSelectedTags([])}
      />

      {/* Filtered Reflection Card List */}
      <div className="space-y-4 max-h-[800px] overflow-y-auto pr-1">
        {entries.length === 0 ? (
          <div className="p-12 text-center border border-dashed border-gray-200 dark:border-neutral-800 rounded-3xl text-neutral-400 dark:text-neutral-500">
            <BookOpen className="w-8 h-8 text-neutral-300 dark:text-neutral-600 mx-auto mb-2" />
            <p className="text-xs font-medium text-neutral-600 dark:text-neutral-300">
              No reflection logs logged yet.
            </p>
            <p className="text-[11px] mt-1 max-w-[220px] mx-auto">
              Fill one of the modules on the left to create your first reflection card.
            </p>
          </div>
        ) : filteredEntries.length === 0 ? (
          <div className="p-10 text-center bg-white dark:bg-[#0E1017] border border-gray-100 dark:border-neutral-800/80 rounded-3xl space-y-3">
            <SearchX className="w-8 h-8 text-neutral-300 dark:text-neutral-600 mx-auto" />
            <div className="space-y-1">
              <p className="text-xs font-semibold text-neutral-700 dark:text-neutral-200">
                No matching reflection cards
              </p>
              <p className="text-[11px] text-neutral-400 dark:text-neutral-500 max-w-[250px] mx-auto">
                No entries matched your current search, date range, mood tag, category, or sentiment filters.
              </p>
            </div>
            <button
              type="button"
              onClick={handleResetAllFilters}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset All Filters</span>
            </button>
          </div>
        ) : (
          filteredEntries.map((ent) => (
            <div key={ent.id}>
              <EntryCard
                entry={ent}
                onDelete={onDelete}
                onDuplicate={onDuplicate}
                onToggleFavorite={onToggleFavorite}
                onToggleReadLater={onToggleReadLater}
                onToggleReadStatus={
                  onToggleReadStatus ? handleToggleReadStatusWithProgress : undefined
                }
                onSaveAudioNote={onSaveAudioNote}
                onPrint={handlePrintEntry}
                onGenerateSummary={onGenerateSummary}
                onOpenFullScreen={(selected) => setFullScreenEntryId(selected.id)}
                selectedTags={selectedTags}
                onToggleTag={handleToggleTag}
                searchQuery={searchQuery}
                nowMs={nowMs}
                readingProgress={resolveEntryReadProgress(
                  ent,
                  readingProgressById[ent.id]
                )}
                readingSpeed={readingSpeed}
                categoryDailyReadingGoal={categoryDailyReadingGoals[ent.category]}
                onExportDesign={onExportDesign}
              />
            </div>
          ))
        )}
      </div>

      {/* Full Screen Distraction-Free Entry Reading Modal */}
      <EntryFullScreenModal
        entry={fullScreenEntry}
        onClose={() => setFullScreenEntryId(null)}
        onDelete={onDelete}
        onDuplicate={onDuplicate}
        onToggleFavorite={onToggleFavorite}
        onToggleReadLater={onToggleReadLater}
        onToggleReadStatus={
          onToggleReadStatus ? handleToggleReadStatusWithProgress : undefined
        }
        onPrint={handlePrintEntry}
        onPrevious={
          fullScreenIndex > 0
            ? () => setFullScreenEntryId(filteredEntries[fullScreenIndex - 1].id)
            : undefined
        }
        onNext={
          fullScreenIndex >= 0 && fullScreenIndex < filteredEntries.length - 1
            ? () => setFullScreenEntryId(filteredEntries[fullScreenIndex + 1].id)
            : undefined
        }
        hasPrevious={fullScreenIndex > 0}
        hasNext={
          fullScreenIndex >= 0 && fullScreenIndex < filteredEntries.length - 1
        }
        currentIndex={fullScreenIndex >= 0 ? fullScreenIndex : undefined}
        totalCount={fullScreenIndex >= 0 ? filteredEntries.length : undefined}
        nowMs={nowMs}
        selectedTags={selectedTags}
        onToggleTag={handleToggleTag}
        readingProgress={
          fullScreenEntry
            ? resolveEntryReadProgress(
                fullScreenEntry,
                readingProgressById[fullScreenEntry.id]
              )
            : 0
        }
        onReadingProgressChange={handleReadingProgressChange}
        readingSpeed={readingSpeed}
        onCustomizePdf={(selected) => setCustomizePdfEntry(selected)}
        onExportDesign={onExportDesign}
      />

      {/* Dedicated Print-Friendly Modal & Print Sheet for Single-Entry Printing */}
      <PrintableEntrySheet
        entry={printPreviewEntry}
        onClose={() => setPrintPreviewEntry(null)}
        readingSpeed={readingSpeed}
      />

      {/* Styled PDF Export Modal for Filtered/All Collections or Single Entry */}
      <PdfExportModal
        isOpen={isBatchPdfModalOpen || Boolean(customizePdfEntry)}
        onClose={() => {
          setIsBatchPdfModalOpen(false);
          setCustomizePdfEntry(null);
        }}
        entries={entries}
        filteredEntries={filteredEntries}
        singleEntry={customizePdfEntry}
        readingSpeed={readingSpeed}
        onOpenDesignStudio={
          onExportDesign
            ? (selected) => {
                setIsBatchPdfModalOpen(false);
                setCustomizePdfEntry(null);
                const fallback = selected || customizePdfEntry || filteredEntries[0] || entries[0];
                if (fallback) onExportDesign(fallback);
              }
            : undefined
        }
      />
    </div>
  );
}
