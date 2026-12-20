import { useEffect, useMemo, useRef, useState } from "react";
import { Calendar, ChevronDown, ChevronLeft, ChevronRight, X } from "lucide-react";
import { JournalEntry } from "../types";
import {
  DatePresetId,
  DateRangeFilter,
  EMPTY_DATE_RANGE,
  formatDateRangeLabel,
  isDateRangeActive,
  normalizeDateBounds,
  parseEntryLocalDateKey,
  parseLocalDateKey,
  resolveDatePresetRange,
  toLocalDateKey,
} from "../entrySearch";

interface DateRangePickerProps {
  value: DateRangeFilter;
  onChange: (next: DateRangeFilter) => void;
  entries?: JournalEntry[];
  matchedCount?: number;
}

const QUICK_STRIP_PRESETS: Array<{
  id: Exclude<DatePresetId, "CUSTOM">;
  shortLabel: string;
  title: string;
}> = [
  { id: "ALL", shortLabel: "All", title: "Show entries from all dates" },
  { id: "TODAY", shortLabel: "Today", title: "Show entries logged today" },
  { id: "LAST_7_DAYS", shortLabel: "7D", title: "Show entries from the last 7 days" },
  { id: "LAST_30_DAYS", shortLabel: "30D", title: "Show entries from the last 30 days" },
];

const POPOVER_PRESETS: Array<{
  id: Exclude<DatePresetId, "CUSTOM">;
  label: string;
}> = [
  { id: "ALL", label: "All dates" },
  { id: "TODAY", label: "Today" },
  { id: "LAST_7_DAYS", label: "Last 7 days" },
  { id: "LAST_30_DAYS", label: "Last 30 days" },
  { id: "THIS_MONTH", label: "This month" },
  { id: "LAST_MONTH", label: "Last month" },
];

const WEEKDAY_HEADERS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

export default function DateRangePicker({
  value,
  onChange,
  entries = [],
  matchedCount,
}: DateRangePickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [selectionPhase, setSelectionPhase] = useState<"idle" | "picking-end">("idle");
  const [hoveredDateKey, setHoveredDateKey] = useState<string | null>(null);
  const [viewMonth, setViewMonth] = useState<Date>(() => {
    const base =
      parseLocalDateKey(value.endDate) ??
      parseLocalDateKey(value.startDate) ??
      new Date();
    return new Date(base.getFullYear(), base.getMonth(), 1);
  });

  const containerRef = useRef<HTMLDivElement>(null);

  const isActive = isDateRangeActive(value);
  const todayKey = toLocalDateKey(new Date());

  // Sync displayed calendar month when an external preset/reset updates the filter
  useEffect(() => {
    const anchor =
      parseLocalDateKey(value.endDate) ?? parseLocalDateKey(value.startDate);
    if (anchor) {
      setViewMonth(new Date(anchor.getFullYear(), anchor.getMonth(), 1));
    } else {
      const now = new Date();
      setViewMonth(new Date(now.getFullYear(), now.getMonth(), 1));
      setSelectionPhase("idle");
    }
  }, [value.startDate, value.endDate]);

  // Close popover on outside click or Escape
  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
        setSelectionPhase("idle");
        setHoveredDateKey(null);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false);
        setSelectionPhase("idle");
        setHoveredDateKey(null);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  // Map local YYYY-MM-DD -> count of journal entries on that day for subtle calendar markers
  const { entryCountByDate, latestEntryDateKey } = useMemo(() => {
    const map = new Map<string, number>();
    let latest: string | null = null;
    for (const entry of entries) {
      const key = parseEntryLocalDateKey(entry.timestamp);
      if (!key) continue;
      map.set(key, (map.get(key) || 0) + 1);
      if (!latest || key > latest) {
        latest = key;
      }
    }
    return { entryCountByDate: map, latestEntryDateKey: latest };
  }, [entries]);

  const viewMonthPrefix = `${viewMonth.getFullYear()}-${String(
    viewMonth.getMonth() + 1
  ).padStart(2, "0")}-`;

  const entriesInViewMonth = useMemo(() => {
    let total = 0;
    for (const [dateKey, count] of entryCountByDate.entries()) {
      if (dateKey.startsWith(viewMonthPrefix)) {
        total += count;
      }
    }
    return total;
  }, [entryCountByDate, viewMonthPrefix]);

  // Build 42-cell (6-week) monthly calendar grid
  const calendarDays = useMemo(() => {
    const year = viewMonth.getFullYear();
    const month = viewMonth.getMonth();
    const firstOfMonth = new Date(year, month, 1);
    const startOffset = firstOfMonth.getDay(); // 0 (Sun) - 6 (Sat)
    const gridStart = new Date(year, month, 1 - startOffset);

    const cells: Array<{
      key: string;
      dayNumber: number;
      inCurrentMonth: boolean;
    }> = [];

    for (let i = 0; i < 42; i++) {
      const d = new Date(
        gridStart.getFullYear(),
        gridStart.getMonth(),
        gridStart.getDate() + i
      );
      cells.push({
        key: toLocalDateKey(d),
        dayNumber: d.getDate(),
        inCurrentMonth: d.getMonth() === month,
      });
    }
    return cells;
  }, [viewMonth]);

  const normalizedBounds = useMemo(() => {
    if (selectionPhase === "picking-end" && value.startDate && hoveredDateKey) {
      return normalizeDateBounds(value.startDate, hoveredDateKey);
    }
    return normalizeDateBounds(value.startDate, value.endDate);
  }, [selectionPhase, value.startDate, value.endDate, hoveredDateKey]);

  const handleSelectPreset = (preset: Exclude<DatePresetId, "CUSTOM">) => {
    const resolved = resolveDatePresetRange(preset);
    onChange(resolved);
    setSelectionPhase("idle");
    setHoveredDateKey(null);
  };

  const handleClear = () => {
    onChange(EMPTY_DATE_RANGE);
    setSelectionPhase("idle");
    setHoveredDateKey(null);
  };

  const handleDayClick = (dateKey: string) => {
    if (selectionPhase === "picking-end" && value.startDate) {
      const { start, end } = normalizeDateBounds(value.startDate, dateKey);
      onChange({
        preset: "CUSTOM",
        startDate: start,
        endDate: end,
      });
      setSelectionPhase("idle");
      setHoveredDateKey(null);
      return;
    }

    // First click immediately filters to that specific calendar day and invites optional range end
    onChange({
      preset: "CUSTOM",
      startDate: dateKey,
      endDate: dateKey,
    });
    setSelectionPhase("picking-end");
  };

  const handleManualInputChange = (field: "startDate" | "endDate", nextVal: string) => {
    setSelectionPhase("idle");
    const nextStart = field === "startDate" ? nextVal : value.startDate;
    const nextEnd = field === "endDate" ? nextVal : value.endDate;

    if (!nextStart && !nextEnd) {
      onChange(EMPTY_DATE_RANGE);
      return;
    }

    onChange({
      preset: "CUSTOM",
      startDate: nextStart,
      endDate: nextEnd,
    });
  };

  const activeRangeSummary = isActive ? formatDateRangeLabel(value) : "Pick dates";
  const viewMonthLabel = viewMonth.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

  const isTriggerHighlighted =
    isOpen ||
    (isActive &&
      value.preset !== "TODAY" &&
      value.preset !== "LAST_7_DAYS" &&
      value.preset !== "LAST_30_DAYS");

  return (
    <div ref={containerRef} className="relative" data-testid="date-range-picker">
      {/* Compact Top Time Frame & Custom Calendar Trigger Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-white dark:bg-[#0E1017] rounded-2xl px-2.5 py-2 border border-gray-100 dark:border-neutral-800/80">
        <div
          role="group"
          aria-label="Quick time frame filters"
          className="flex flex-wrap items-center gap-1 min-w-0"
        >
          {QUICK_STRIP_PRESETS.map((preset) => {
            const isSelected =
              preset.id === "ALL"
                ? !isActive
                : value.preset === preset.id;

            return (
              <button
                key={preset.id}
                type="button"
                data-testid={`date-preset-${preset.id.toLowerCase()}`}
                aria-pressed={isSelected}
                title={preset.title}
                onClick={() => handleSelectPreset(preset.id)}
                className={`px-2 py-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40 ${
                  isSelected
                    ? "bg-emerald-600 text-white font-semibold shadow-2xs"
                    : "bg-gray-50 dark:bg-neutral-900 text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100"
                }`}
              >
                {preset.shortLabel}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            data-testid="date-range-trigger"
            aria-expanded={isOpen}
            aria-haspopup="dialog"
            aria-label={`Filter journal entries by date range (${formatDateRangeLabel(value)})`}
            title="Select specific calendar dates or custom time frames"
            onClick={() => {
              setIsOpen((prev) => !prev);
              setSelectionPhase("idle");
              setHoveredDateKey(null);
            }}
            className={`h-7 px-2.5 rounded-lg border text-[11px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40 ${
              isTriggerHighlighted
                ? "bg-emerald-50 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 font-semibold"
                : "bg-gray-50 dark:bg-neutral-900 border-gray-200/80 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-neutral-100"
            }`}
          >
            <Calendar className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span className="max-w-[125px] truncate">{activeRangeSummary}</span>
            <ChevronDown
              className={`w-3 h-3 opacity-70 transition-transform duration-150 shrink-0 ${
                isOpen ? "rotate-180" : ""
              }`}
            />
          </button>

          {isActive && (
            <button
              type="button"
              data-testid="date-range-clear"
              onClick={handleClear}
              aria-label="Clear date range filter"
              title="Clear date filter"
              className="p-1 rounded-lg text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 hover:bg-gray-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Interactive Calendar & Time Frame Popover */}
      {isOpen && (
        <div
          role="dialog"
          aria-label="Filter journal entries by date range or time frame"
          data-testid="date-range-popover"
          className="absolute right-0 top-full mt-2 w-full sm:w-[340px] z-30 bg-white dark:bg-[#12151E] border border-gray-200 dark:border-neutral-800 rounded-2xl shadow-xl p-3.5 space-y-3 text-left"
        >
          {/* Presets Header & Grid */}
          <div className="space-y-2 pb-2.5 border-b border-gray-100 dark:border-neutral-800">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-100">
                Time Frame & Dates
              </span>
              {isActive && (
                <button
                  type="button"
                  onClick={handleClear}
                  className="text-[11px] font-medium text-neutral-500 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                >
                  Clear dates
                </button>
              )}
            </div>

            <div className="grid grid-cols-3 gap-1">
              {POPOVER_PRESETS.map((preset) => {
                const isSelected =
                  preset.id === "ALL" ? !isActive : value.preset === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleSelectPreset(preset.id)}
                    className={`px-2 py-1.5 rounded-lg text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap truncate focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40 ${
                      isSelected
                        ? "bg-emerald-600 text-white font-semibold"
                        : "bg-gray-50 dark:bg-neutral-900 text-neutral-600 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-neutral-100"
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Monthly Calendar Navigation & Grid */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                aria-label="Previous month"
                onClick={() =>
                  setViewMonth(
                    (prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1)
                  )
                }
                className="p-1.5 rounded-lg text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-100 hover:bg-gray-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <div className="flex items-center gap-2 min-w-0">
                <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-100 tabular-nums">
                  {viewMonthLabel}
                </span>
                {(viewMonth.getFullYear() !== new Date().getFullYear() ||
                  viewMonth.getMonth() !== new Date().getMonth()) && (
                  <button
                    type="button"
                    onClick={() => {
                      const now = new Date();
                      setViewMonth(new Date(now.getFullYear(), now.getMonth(), 1));
                    }}
                    className="text-[10px] font-medium text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Today
                  </button>
                )}
                {entriesInViewMonth === 0 &&
                  latestEntryDateKey &&
                  !latestEntryDateKey.startsWith(viewMonthPrefix) && (
                    <button
                      type="button"
                      onClick={() => {
                        const parsed = parseLocalDateKey(latestEntryDateKey);
                        if (parsed) {
                          setViewMonth(
                            new Date(parsed.getFullYear(), parsed.getMonth(), 1)
                          );
                        }
                      }}
                      className="text-[10px] font-medium text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Latest
                    </button>
                  )}
              </div>

              <button
                type="button"
                aria-label="Next month"
                onClick={() =>
                  setViewMonth(
                    (prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1)
                  )
                }
                className="p-1.5 rounded-lg text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-100 hover:bg-gray-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center justify-between gap-2 text-[10px] text-neutral-400 dark:text-neutral-500 px-0.5">
              <span className="truncate">
                {selectionPhase === "picking-end"
                  ? "Select a second date to complete the range"
                  : "Click a day or pick two dates for a range"}
              </span>
              <span className="font-mono tabular-nums shrink-0">
                {entriesInViewMonth} {entriesInViewMonth === 1 ? "entry" : "entries"}
              </span>
            </div>

            {/* Weekday Header */}
            <div className="grid grid-cols-7 gap-0.5 text-center">
              {WEEKDAY_HEADERS.map((dayName) => (
                <span
                  key={dayName}
                  className="text-[10px] font-medium text-neutral-400 dark:text-neutral-500 py-1"
                >
                  {dayName}
                </span>
              ))}
            </div>

            {/* Day Cells */}
            <div
              className="grid grid-cols-7 gap-0.5"
              onMouseLeave={() => setHoveredDateKey(null)}
            >
              {calendarDays.map((cell) => {
                const count = entryCountByDate.get(cell.key) || 0;
                const { start, end } = normalizedBounds;
                const isStart = Boolean(start && cell.key === start);
                const isEnd = Boolean(end && cell.key === end);
                const isEndpoint = isStart || isEnd;
                const isInRange = Boolean(
                  (start && end && cell.key > start && cell.key < end) ||
                    (start && !end && cell.key > start) ||
                    (!start && end && cell.key < end)
                );
                const isToday = cell.key === todayKey;

                return (
                  <button
                    key={cell.key}
                    type="button"
                    data-testid={`calendar-day-${cell.key}`}
                    onClick={() => handleDayClick(cell.key)}
                    onMouseEnter={() => {
                      if (selectionPhase === "picking-end") {
                        setHoveredDateKey(cell.key);
                      }
                    }}
                    aria-label={`${cell.key}${count > 0 ? ` (${count} ${count === 1 ? "entry" : "entries"})` : ""}`}
                    aria-pressed={isEndpoint}
                    title={
                      count > 0
                        ? `${cell.key}: ${count} ${count === 1 ? "entry" : "entries"}`
                        : cell.key
                    }
                    className={`relative h-8 rounded-lg text-[11px] font-mono tabular-nums flex flex-col items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40 ${
                      isEndpoint
                        ? "bg-emerald-600 text-white font-semibold"
                        : isInRange
                        ? "bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 font-medium"
                        : cell.inCurrentMonth
                        ? "text-neutral-700 dark:text-neutral-200 hover:bg-gray-100 dark:hover:bg-neutral-800"
                        : "text-neutral-300 dark:text-neutral-600 hover:bg-gray-50 dark:hover:bg-neutral-900"
                    } ${
                      isToday && !isEndpoint
                        ? "ring-1 ring-inset ring-emerald-500/50"
                        : ""
                    }`}
                  >
                    <span className="leading-none">{cell.dayNumber}</span>
                    {count > 0 && (
                      <span
                        aria-hidden="true"
                        className={`mt-0.5 h-[2px] w-2.5 rounded-full ${
                          isEndpoint
                            ? "bg-white/80"
                            : "bg-emerald-500 dark:bg-emerald-400"
                        }`}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Exact Start / End Date Inputs */}
          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-gray-100 dark:border-neutral-800">
            <label className="space-y-1 block">
              <span className="text-[10px] font-medium text-neutral-500 dark:text-neutral-400 block">
                From date
              </span>
              <input
                type="date"
                data-testid="date-range-start-input"
                aria-label="Filter from date"
                value={value.startDate}
                onChange={(e) => handleManualInputChange("startDate", e.target.value)}
                className="w-full h-8 px-2 rounded-lg bg-gray-50 dark:bg-neutral-900 border border-gray-200 dark:border-neutral-800 text-[11px] font-mono tabular-nums text-neutral-800 dark:text-neutral-100 focus:outline-none focus:border-emerald-500/60"
              />
            </label>

            <label className="space-y-1 block">
              <span className="text-[10px] font-medium text-neutral-500 dark:text-neutral-400 block">
                To date
              </span>
              <input
                type="date"
                data-testid="date-range-end-input"
                aria-label="Filter to date"
                value={value.endDate}
                onChange={(e) => handleManualInputChange("endDate", e.target.value)}
                className="w-full h-8 px-2 rounded-lg bg-gray-50 dark:bg-neutral-900 border border-gray-200 dark:border-neutral-800 text-[11px] font-mono tabular-nums text-neutral-800 dark:text-neutral-100 focus:outline-none focus:border-emerald-500/60"
              />
            </label>
          </div>

          {/* Popover Footer */}
          <div className="flex items-center justify-between pt-2 border-t border-gray-100 dark:border-neutral-800 text-[11px]">
            <span className="text-neutral-500 dark:text-neutral-400 font-mono tabular-nums">
              {typeof matchedCount === "number"
                ? `${matchedCount} ${matchedCount === 1 ? "entry" : "entries"} matched`
                : formatDateRangeLabel(value)}
            </span>
            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                setSelectionPhase("idle");
                setHoveredDateKey(null);
              }}
              className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-medium text-xs transition-colors cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
