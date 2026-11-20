import { useState, useMemo, useRef, useEffect } from "react";
import { JournalEntry } from "../types";
import EntryCard from "./EntryCard";
import EntryFullScreenModal from "./EntryFullScreenModal";
import DateRangePicker from "./DateRangePicker";
import {
  CategoryFilter,
  DateRangeFilter,
  EMPTY_DATE_RANGE,
  SentimentFilter,
  buildEntrySearchCorpus,
  extractAvailableTags,
  filterReflectionEntries,
  isDateRangeActive,
  normalizeTag,
} from "../entrySearch";
import {
  BookOpen,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  FileJson,
  Plus,
  RotateCcw,
  Search,
  SearchX,
  Star,
  Tag,
  X,
} from "lucide-react";
import { downloadAllJournalCsv, downloadJournalJson } from "../csvExport";

interface ReflectionSidebarProps {
  entries: JournalEntry[];
  onDelete: (id: string) => void;
  onDuplicate: (entry: JournalEntry) => void;
  onToggleFavorite?: (id: string) => void;
  onGenerateSummary?: (entry: JournalEntry) => Promise<void> | void;
  selectedTags?: string[];
  onSelectedTagsChange?: (tags: string[]) => void;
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

export default function ReflectionSidebar({
  entries,
  onDelete,
  onDuplicate,
  onToggleFavorite,
  onGenerateSummary,
  selectedTags: controlledSelectedTags,
  onSelectedTagsChange,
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
  const [dateRange, setDateRange] = useState<DateRangeFilter>(EMPTY_DATE_RANGE);

  const [isTagMenuOpen, setIsTagMenuOpen] = useState(false);
  const [tagMenuQuery, setTagMenuQuery] = useState("");
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [fullScreenEntryId, setFullScreenEntryId] = useState<string | null>(null);
  const [canScrollTagsLeft, setCanScrollTagsLeft] = useState(false);
  const [canScrollTagsRight, setCanScrollTagsRight] = useState(false);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const tagMenuContainerRef = useRef<HTMLDivElement>(null);
  const tagScrollRowRef = useRef<HTMLDivElement>(null);

  // Refresh relative timestamps once per minute so "Just now" -> "1m ago" stays current
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 60_000);
    return () => window.clearInterval(timer);
  }, []);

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
  const visibleMenuTags = useMemo(() => {
    const q = tagMenuQuery.trim().toLowerCase();
    if (!q) return availableTags;
    return availableTags.filter(
      (item) => item.tag.includes(q) || item.tag.slice(1).includes(q)
    );
  }, [availableTags, tagMenuQuery]);

  const favoriteCount = useMemo(
    () => entries.filter((entry) => Boolean(entry.favorite)).length,
    [entries]
  );

  // Compute filtered reflection entries (pinned favorites automatically ordered first)
  const filteredEntries = useMemo(
    () =>
      filterReflectionEntries(entries, corpusById, {
        searchQuery,
        selectedTags,
        selectedCategory,
        selectedSentiment,
        favoritesOnly,
        dateRange,
      }),
    [entries, corpusById, searchQuery, selectedTags, selectedCategory, selectedSentiment, favoritesOnly, dateRange]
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
    setDateRange(EMPTY_DATE_RANGE);
    setTagMenuQuery("");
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
  }, [availableTags.length, selectedTags.length]);

  const scrollTagStrip = (direction: "left" | "right") => {
    const el = tagScrollRowRef.current;
    if (!el) return;
    el.scrollBy({
      left: direction === "left" ? -180 : 180,
      behavior: "smooth",
    });
  };

  return (
    <div className="lg:col-span-5 space-y-4">
      {/* Top Real-Time Content & Summary Search Bar */}
      <div role="search" aria-label="Search journal entries by content and summary" className="relative">
        <label htmlFor="reflection-filter-input" className="sr-only">
          Search journal entries in real time by content and summary text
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
          aria-label="Search journal entries by content and summary"
          placeholder="Search entries by content or summary (press /)..."
          title="Real-time search across journal content, AI summaries, reflections, and tags"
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
          </div>
        </div>
      </div>

      {/* Multi-Faceted Filter Toolbar */}
      <div className="bg-white dark:bg-[#0E1017] rounded-2xl p-3.5 border border-gray-100 dark:border-neutral-800/80 space-y-3">
        {/* Row 1: Starred Quick Filter + Multi-Select Mood Tag Filter Popover */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
              Refine reflections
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

        {/* Row 4: Horizontal Scrolling Multi-Select Mood Tag Filters */}
        <div className="pt-2 border-t border-gray-100 dark:border-neutral-800/70 space-y-2">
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

          <div
            ref={tagScrollRowRef}
            onScroll={updateTagScrollButtons}
            role="group"
            aria-label="Horizontal mood tag multi-select filters"
            data-testid="mood-tag-scroll-row"
            className="flex items-center gap-1.5 overflow-x-auto no-scrollbar scroll-smooth pb-0.5"
          >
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

            {availableTags.map(({ tag, count }) => {
              const isSelected = selectedTags.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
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
            })}
          </div>
        </div>
      </div>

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
                onGenerateSummary={onGenerateSummary}
                onOpenFullScreen={(selected) => setFullScreenEntryId(selected.id)}
                selectedTags={selectedTags}
                onToggleTag={handleToggleTag}
                searchQuery={searchQuery}
                nowMs={nowMs}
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
      />
    </div>
  );
}
