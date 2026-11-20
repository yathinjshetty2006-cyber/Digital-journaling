import { useEffect, useMemo, useState } from "react";
import { JournalCategory, JournalEntry } from "../types";
import {
  ALL_JOURNAL_CATEGORIES,
  CsvExportOptions,
  CsvExportScope,
  DATE_RANGE_PRESETS,
  DateRangePreset,
  downloadJournalJson,
  filterEntriesByDateRange,
  filterEntriesForCsvExport,
  parseLocalDateBoundary,
  resolvePresetDateRange,
} from "../csvExport";
import { Download, FileJson, RotateCcw, SlidersHorizontal, X } from "lucide-react";

export interface DashboardExportSettingsProps {
  isOpen: boolean;
  entries: JournalEntry[];
  initialOptions: CsvExportOptions;
  onClose: () => void;
  onApplyOptions: (options: CsvExportOptions) => void;
  onConfirmDownload: (options: CsvExportOptions) => void;
  onConfirmDownloadJson?: (options: CsvExportOptions) => void;
}

const CATEGORY_METADATA: Record<JournalCategory, { subtitle: string }> = {
  Dream: { subtitle: "Sleep quality & lucidity logs" },
  Gratitude: { subtitle: "Daily appreciations & wins" },
  SWOT: { subtitle: "Strategic matrices & action plans" },
  Calling: { subtitle: "Purpose & life alignment scores" },
  Decision: { subtitle: "Options & factor ratings" },
  Habit: { subtitle: "Triggers & weekly consistency" },
};

const SCOPE_OPTIONS: {
  value: CsvExportScope;
  title: string;
  desc: string;
}[] = [
  {
    value: "complete",
    title: "Complete Analytics Report",
    desc: "Entries, category summary & sentiment trends",
  },
  {
    value: "entries",
    title: "Journal Entries & Module Data",
    desc: "Flat spreadsheet of entries and category fields",
  },
  {
    value: "categories",
    title: "Category Breakdown Summary",
    desc: "Per-category totals, shares & key metrics",
  },
  {
    value: "trends",
    title: "Sentiment Trends Timeline",
    desc: "Daily scores & 3-day rolling averages",
  },
];

export function DashboardExportSettings({
  isOpen,
  entries,
  initialOptions,
  onClose,
  onApplyOptions,
  onConfirmDownload,
  onConfirmDownloadJson,
}: DashboardExportSettingsProps) {
  const resolveInitialPreset = (opts: CsvExportOptions): DateRangePreset => {
    if (opts.dateRangePreset) return opts.dateRangePreset;
    if (opts.startDate || opts.endDate) return "custom";
    return "all";
  };

  const [scope, setScope] = useState<CsvExportScope>(initialOptions.scope);
  const [selectedCategories, setSelectedCategories] = useState<JournalCategory[]>(
    initialOptions.selectedCategories
  );
  const [datePreset, setDatePreset] = useState<DateRangePreset>(() =>
    resolveInitialPreset(initialOptions)
  );
  const [customStartDate, setCustomStartDate] = useState<string>(
    initialOptions.startDate || ""
  );
  const [customEndDate, setCustomEndDate] = useState<string>(
    initialOptions.endDate || ""
  );

  // Sync modal state whenever it opens
  useEffect(() => {
    if (!isOpen) return;
    const preset = resolveInitialPreset(initialOptions);
    setScope(initialOptions.scope);
    setSelectedCategories(initialOptions.selectedCategories);
    setDatePreset(preset);
    if (preset === "custom") {
      setCustomStartDate(initialOptions.startDate || "");
      setCustomEndDate(initialOptions.endDate || "");
    } else {
      const resolved = resolvePresetDateRange(preset);
      setCustomStartDate(resolved.startDate || "");
      setCustomEndDate(resolved.endDate || "");
    }
  }, [isOpen, initialOptions]);

  // Escape key dismissal and body scroll lock
  useEffect(() => {
    if (!isOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose]);

  const handleSelectDatePreset = (preset: DateRangePreset) => {
    setDatePreset(preset);
    if (preset !== "custom") {
      const resolved = resolvePresetDateRange(preset);
      setCustomStartDate(resolved.startDate || "");
      setCustomEndDate(resolved.endDate || "");
    }
  };

  const activeRange = useMemo(
    () =>
      resolvePresetDateRange(
        datePreset,
        customStartDate || undefined,
        customEndDate || undefined
      ),
    [datePreset, customStartDate, customEndDate]
  );

  const isDateRangeInvalid = useMemo(() => {
    if (datePreset !== "custom" || !customStartDate || !customEndDate) return false;
    const startMs = parseLocalDateBoundary(customStartDate, "start");
    const endMs = parseLocalDateBoundary(customEndDate, "end");
    if (startMs === null || endMs === null) return false;
    return startMs > endMs;
  }, [datePreset, customStartDate, customEndDate]);

  // Entries within active date range (for live per-category counts)
  const dateFilteredEntries = useMemo(() => {
    if (isDateRangeInvalid) return [];
    return filterEntriesByDateRange(
      entries,
      activeRange.startDate,
      activeRange.endDate
    );
  }, [entries, activeRange.startDate, activeRange.endDate, isDateRangeInvalid]);

  const categoryCountsInRange = useMemo(() => {
    const counts: Record<JournalCategory, number> = {
      Dream: 0,
      Gratitude: 0,
      SWOT: 0,
      Calling: 0,
      Decision: 0,
      Habit: 0,
    };
    for (const entry of dateFilteredEntries) {
      counts[entry.category] = (counts[entry.category] || 0) + 1;
    }
    return counts;
  }, [dateFilteredEntries]);

  const matchingEntries = useMemo(() => {
    if (isDateRangeInvalid) return [];
    return filterEntriesForCsvExport(entries, {
      selectedCategories,
      dateRangePreset: datePreset,
      startDate: activeRange.startDate,
      endDate: activeRange.endDate,
    });
  }, [
    entries,
    selectedCategories,
    datePreset,
    activeRange.startDate,
    activeRange.endDate,
    isDateRangeInvalid,
  ]);

  const toggleCategory = (category: JournalCategory) => {
    setSelectedCategories((prev) =>
      prev.includes(category)
        ? prev.filter((c) => c !== category)
        : [...prev, category]
    );
  };

  const handleResetDefaults = () => {
    setScope("complete");
    setSelectedCategories(ALL_JOURNAL_CATEGORIES);
    setDatePreset("all");
    setCustomStartDate("");
    setCustomEndDate("");
  };

  const canConfirm = !isDateRangeInvalid && selectedCategories.length > 0;

  const buildConfiguredOptions = (): CsvExportOptions => ({
    scope,
    selectedCategories,
    dateRangePreset: datePreset,
    startDate: activeRange.startDate,
    endDate: activeRange.endDate,
    dateRangeLabel: activeRange.label,
  });

  const handleApplyOnly = () => {
    if (!canConfirm) return;
    onApplyOptions(buildConfiguredOptions());
    onClose();
  };

  const handleTriggerDownload = () => {
    if (!canConfirm) return;
    onConfirmDownload(buildConfiguredOptions());
  };

  const handleTriggerJsonDownload = () => {
    if (!canConfirm) return;
    const opts = buildConfiguredOptions();
    if (onConfirmDownloadJson) {
      onConfirmDownloadJson(opts);
    } else {
      downloadJournalJson(entries, opts);
      onClose();
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="dashboard-export-settings-title"
        className="w-full max-w-2xl bg-white dark:bg-[#0E1017] border border-neutral-200 dark:border-neutral-800 rounded-2xl shadow-2xl overflow-hidden text-left"
      >
        {/* Modal Header */}
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-neutral-200/80 dark:border-neutral-800">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/70 dark:border-emerald-900/60 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
              <SlidersHorizontal className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2
                id="dashboard-export-settings-title"
                className="text-base font-semibold text-neutral-900 dark:text-neutral-100 tracking-tight"
              >
                Dashboard Export Settings
              </h2>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                Toggle a date range and reflection categories to filter your CSV export.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Dashboard Export Settings"
            className="w-9 h-9 rounded-xl flex items-center justify-center text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-900 transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="px-6 py-5 space-y-6 max-h-[75vh] overflow-y-auto">
          {/* 1. Date Range Toggles */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">
                Date Range
              </span>
              <span className="text-xs text-neutral-500 dark:text-neutral-400 font-mono tabular-nums">
                {activeRange.startDate && activeRange.endDate
                  ? `${activeRange.startDate} to ${activeRange.endDate}`
                  : activeRange.startDate
                    ? `From ${activeRange.startDate}`
                    : activeRange.endDate
                      ? `Through ${activeRange.endDate}`
                      : "All recorded dates"}
              </span>
            </div>

            {/* Segmented Date Range Toggles: Last 7 Days, Last 30 Days, All Time, Custom Range */}
            <div
              role="radiogroup"
              aria-label="Select export date range"
              className="grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 rounded-xl bg-neutral-100 dark:bg-neutral-900 border border-neutral-200/70 dark:border-neutral-800"
            >
              {DATE_RANGE_PRESETS.map((preset) => {
                const isActive = datePreset === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    role="radio"
                    aria-checked={isActive}
                    onClick={() => handleSelectDatePreset(preset.id)}
                    className={`h-9 px-3 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40 ${
                      isActive
                        ? "bg-white dark:bg-[#0E1017] text-neutral-900 dark:text-neutral-100 shadow-xs border border-neutral-200/80 dark:border-neutral-700"
                        : "text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200"
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>

            {/* Optional Custom Start / End Date Inputs when Custom Range is toggled */}
            {datePreset === "custom" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div className="space-y-1">
                  <label
                    htmlFor="export-settings-start-date"
                    className="block text-xs font-medium text-neutral-600 dark:text-neutral-400"
                  >
                    Start Date (Inclusive)
                  </label>
                  <input
                    id="export-settings-start-date"
                    type="date"
                    value={customStartDate}
                    max={customEndDate || undefined}
                    onChange={(e) => setCustomStartDate(e.target.value)}
                    className="w-full h-10 px-3 bg-neutral-50 dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 text-xs font-mono tabular-nums rounded-xl border border-neutral-200 dark:border-neutral-800 focus:outline-none focus:border-emerald-500/60 focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="export-settings-end-date"
                    className="block text-xs font-medium text-neutral-600 dark:text-neutral-400"
                  >
                    End Date (Inclusive)
                  </label>
                  <input
                    id="export-settings-end-date"
                    type="date"
                    value={customEndDate}
                    min={customStartDate || undefined}
                    onChange={(e) => setCustomEndDate(e.target.value)}
                    className="w-full h-10 px-3 bg-neutral-50 dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 text-xs font-mono tabular-nums rounded-xl border border-neutral-200 dark:border-neutral-800 focus:outline-none focus:border-emerald-500/60 focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>
              </div>
            )}

            {isDateRangeInvalid && (
              <p className="text-xs text-rose-600 dark:text-rose-400 font-medium">
                Start date must be on or before the end date.
              </p>
            )}
          </div>

          {/* 2. Journal Category Toggles */}
          <div className="space-y-3 pt-5 border-t border-neutral-200/80 dark:border-neutral-800">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs">
                <span className="font-semibold text-neutral-900 dark:text-neutral-100">
                  Journal Categories
                </span>
                <span aria-hidden="true" className="text-neutral-300 dark:text-neutral-700">
                  ·
                </span>
                <span className="text-neutral-500 dark:text-neutral-400 font-mono tabular-nums">
                  {selectedCategories.length}/{ALL_JOURNAL_CATEGORIES.length} enabled
                </span>
              </div>

              <div className="flex items-center gap-2.5 text-xs">
                <button
                  type="button"
                  onClick={() => setSelectedCategories(ALL_JOURNAL_CATEGORIES)}
                  className="font-medium text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer whitespace-nowrap shrink-0"
                >
                  Select all
                </button>
                <span className="text-neutral-300 dark:text-neutral-700" aria-hidden="true">
                  ·
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedCategories([])}
                  className="font-medium text-neutral-500 dark:text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-200 hover:underline cursor-pointer whitespace-nowrap shrink-0"
                >
                  Clear all
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {ALL_JOURNAL_CATEGORIES.map((category) => {
                const isSelected = selectedCategories.includes(category);
                const count = categoryCountsInRange[category] || 0;
                const meta = CATEGORY_METADATA[category];

                return (
                  <button
                    key={category}
                    type="button"
                    role="switch"
                    aria-checked={isSelected}
                    onClick={() => toggleCategory(category)}
                    className={`min-h-12 px-3.5 py-2.5 rounded-xl border flex items-center justify-between gap-3 text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40 ${
                      isSelected
                        ? "bg-emerald-50/50 dark:bg-emerald-950/25 border-emerald-300 dark:border-emerald-800/80"
                        : "bg-neutral-50/70 dark:bg-neutral-900/60 border-neutral-200/80 dark:border-neutral-800 hover:border-neutral-300 dark:hover:border-neutral-700"
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-xs">
                        <span
                          className={`font-semibold whitespace-nowrap ${
                            isSelected
                              ? "text-neutral-900 dark:text-neutral-100"
                              : "text-neutral-600 dark:text-neutral-400"
                          }`}
                        >
                          {category}
                        </span>
                        <span aria-hidden="true" className="text-neutral-300 dark:text-neutral-700">
                          ·
                        </span>
                        <span className="font-mono tabular-nums text-neutral-500 dark:text-neutral-400 whitespace-nowrap">
                          {count} {count === 1 ? "entry" : "entries"}
                        </span>
                      </div>
                      <p className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate mt-0.5">
                        {meta.subtitle}
                      </p>
                    </div>

                    {/* Accessible Switch Thumb */}
                    <span
                      aria-hidden="true"
                      className={`w-9 h-5 rounded-full p-0.5 transition-colors shrink-0 flex items-center ${
                        isSelected
                          ? "bg-emerald-600"
                          : "bg-neutral-300 dark:bg-neutral-700"
                      }`}
                    >
                      <span
                        className={`w-4 h-4 rounded-full bg-white shadow-xs transition-transform duration-150 ${
                          isSelected ? "translate-x-4" : "translate-x-0"
                        }`}
                      />
                    </span>
                  </button>
                );
              })}
            </div>

            {selectedCategories.length === 0 && (
              <p className="text-xs text-rose-600 dark:text-rose-400 font-medium">
                Enable at least one journal category to export CSV data.
              </p>
            )}
          </div>

          {/* 3. CSV Dataset Scope */}
          <div className="space-y-3 pt-5 border-t border-neutral-200/80 dark:border-neutral-800">
            <span className="block text-xs font-semibold text-neutral-900 dark:text-neutral-100">
              CSV Report Structure
            </span>

            <div
              className="grid grid-cols-1 sm:grid-cols-2 gap-2"
              role="radiogroup"
              aria-label="CSV report structure"
            >
              {SCOPE_OPTIONS.map((opt) => {
                const isSelected = scope === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    onClick={() => setScope(opt.value)}
                    className={`p-3 rounded-xl border text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40 ${
                      isSelected
                        ? "bg-emerald-50/50 dark:bg-emerald-950/25 border-emerald-300 dark:border-emerald-800/80"
                        : "bg-neutral-50/70 dark:bg-neutral-900/60 border-neutral-200/80 dark:border-neutral-800 hover:border-neutral-300 dark:hover:border-neutral-700"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-xs font-semibold ${
                          isSelected
                            ? "text-neutral-900 dark:text-neutral-100"
                            : "text-neutral-700 dark:text-neutral-300"
                        }`}
                      >
                        {opt.title}
                      </span>
                      <span
                        aria-hidden="true"
                        className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                          isSelected
                            ? "border-emerald-600 bg-emerald-600"
                            : "border-neutral-300 dark:border-neutral-700"
                        }`}
                      >
                        {isSelected && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                      </span>
                    </div>
                    <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5 leading-snug">
                      {opt.desc}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-4 bg-neutral-50/80 dark:bg-neutral-900/60 border-t border-neutral-200/80 dark:border-neutral-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-neutral-600 dark:text-neutral-300">
            <span className="font-mono tabular-nums font-semibold text-neutral-900 dark:text-neutral-100">
              {matchingEntries.length}
            </span>
            <span>of</span>
            <span className="font-mono tabular-nums">{entries.length}</span>
            <span>entries matched</span>
            <span aria-hidden="true" className="text-neutral-300 dark:text-neutral-700">
              ·
            </span>
            <button
              type="button"
              onClick={handleResetDefaults}
              className="inline-flex items-center gap-1 text-xs font-medium text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200 cursor-pointer whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset</span>
            </button>
          </div>

          <div className="flex items-center justify-end gap-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="h-10 px-3.5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0E1017] text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-900 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40"
            >
              Cancel
            </button>

            <button
              type="button"
              onClick={handleApplyOnly}
              disabled={!canConfirm}
              className="h-10 px-3.5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0E1017] text-neutral-800 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-900 disabled:opacity-45 disabled:cursor-not-allowed text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40"
            >
              Apply Filters
            </button>

            <button
              type="button"
              onClick={handleTriggerJsonDownload}
              disabled={!canConfirm}
              title="Download structured JSON file of filtered entries for local archival"
              className="h-10 px-3.5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0E1017] text-neutral-800 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-900 disabled:opacity-45 disabled:cursor-not-allowed text-xs font-medium inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40"
            >
              <FileJson className="w-3.5 h-3.5 shrink-0 text-amber-500" />
              <span>Download JSON</span>
            </button>

            <button
              type="button"
              onClick={handleTriggerDownload}
              disabled={!canConfirm}
              title="Download CSV report of filtered entries"
              className="h-10 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-45 disabled:cursor-not-allowed text-white text-xs font-medium inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40"
            >
              <Download className="w-3.5 h-3.5 shrink-0" />
              <span>Download CSV</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default DashboardExportSettings;
