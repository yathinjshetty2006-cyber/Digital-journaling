import { useMemo, useState } from "react";
import { BarChart3, ChevronDown, ChevronUp } from "lucide-react";
import { JournalEntry } from "../types";
import {
  MoodTagDistributionItem,
  computeVisibleMoodTagDistribution,
} from "../entrySearch";

interface MoodTagDistributionProps {
  entries: JournalEntry[];
  selectedTags: string[];
  onToggleTag: (tag: string) => void;
  onClearTags?: () => void;
}

const DEFAULT_TAG_LIMIT = 5;

export default function MoodTagDistribution({
  entries,
  selectedTags,
  onToggleTag,
  onClearTags,
}: MoodTagDistributionProps) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [showAllTags, setShowAllTags] = useState(false);
  const [hoveredTag, setHoveredTag] = useState<string | null>(null);

  const summary = useMemo(
    () =>
      computeVisibleMoodTagDistribution(
        entries,
        showAllTags ? undefined : DEFAULT_TAG_LIMIT
      ),
    [entries, showAllTags]
  );

  // Do not render when there are no visible entries at all
  if (entries.length === 0) {
    return null;
  }

  const activeHoverItem: MoodTagDistributionItem | null = hoveredTag
    ? summary.items.find((item) => item.tag === hoveredTag) ?? null
    : null;

  const topItem = summary.items[0] ?? null;

  return (
    <section
      aria-label="Mood tag distribution across visible entries"
      data-testid="mood-tag-distribution"
      className="bg-white dark:bg-[#0E1017] rounded-2xl p-3.5 border border-gray-100 dark:border-neutral-800/80 space-y-2.5"
    >
      {/* Header Row */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <BarChart3
            className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0"
            aria-hidden="true"
          />
          <h3 className="text-xs font-semibold text-neutral-700 dark:text-neutral-200 tracking-tight truncate">
            Mood Tag Distribution
          </h3>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span
            data-testid="mood-tag-distribution-meta"
            className="text-[11px] font-mono tabular-nums text-neutral-400 dark:text-neutral-500 whitespace-nowrap"
          >
            {summary.uniqueTagCount}{" "}
            {summary.uniqueTagCount === 1 ? "tag" : "tags"}
            <span aria-hidden="true"> · </span>
            {summary.taggedEntryCount}/{summary.visibleEntryCount} tagged
          </span>

          <button
            type="button"
            data-testid="mood-tag-distribution-toggle"
            onClick={() => setIsCollapsed((prev) => !prev)}
            aria-expanded={!isCollapsed}
            aria-controls="mood-tag-distribution-body"
            aria-label={
              isCollapsed
                ? "Expand mood tag distribution chart"
                : "Collapse mood tag distribution chart"
            }
            title={
              isCollapsed
                ? "Show mood tag distribution"
                : "Hide mood tag distribution"
            }
            className="p-1 rounded-lg text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 hover:bg-gray-100 dark:hover:bg-neutral-900 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40"
          >
            {isCollapsed ? (
              <ChevronDown className="w-3.5 h-3.5" />
            ) : (
              <ChevronUp className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </div>

      {!isCollapsed && (
        <div id="mood-tag-distribution-body" className="space-y-2.5">
          {summary.uniqueTagCount === 0 ? (
            <p className="text-[11px] text-neutral-400 dark:text-neutral-500 leading-relaxed">
              No mood tags assigned to the visible entries yet.
            </p>
          ) : (
            <>
              {/* Live Pattern Summary / Hover Detail Line */}
              <div className="flex items-center justify-between gap-2 text-[11px] text-neutral-500 dark:text-neutral-400 min-h-[18px]">
                <p className="truncate font-mono tabular-nums">
                  {activeHoverItem ? (
                    <>
                      <span className="font-semibold text-neutral-800 dark:text-neutral-200">
                        {activeHoverItem.tag}
                      </span>
                      <span aria-hidden="true"> · </span>
                      <span>
                        {activeHoverItem.count} of {summary.visibleEntryCount}{" "}
                        {summary.visibleEntryCount === 1 ? "entry" : "entries"}
                      </span>
                      <span aria-hidden="true"> · </span>
                      <span>
                        {activeHoverItem.positive} pos, {activeHoverItem.neutral} neu,{" "}
                        {activeHoverItem.negative} neg
                      </span>
                    </>
                  ) : topItem ? (
                    <>
                      <span>Top mood: </span>
                      <span className="font-semibold text-neutral-700 dark:text-neutral-200">
                        {topItem.tag}
                      </span>
                      <span aria-hidden="true"> · </span>
                      <span>
                        {topItem.count}{" "}
                        {topItem.count === 1 ? "entry" : "entries"} (
                        {topItem.mentionSharePct}%)
                      </span>
                    </>
                  ) : null}
                </p>

                {selectedTags.length > 0 && onClearTags && (
                  <button
                    type="button"
                    onClick={onClearTags}
                    className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Clear filter
                  </button>
                )}
              </div>

              {/* Ranked Horizontal Mood Tag Bars (Sentiment-Segmented) */}
              <div
                role="list"
                aria-label="Mood tag frequency bars"
                data-testid="mood-tag-distribution-bars"
                className="space-y-1.5"
              >
                {summary.items.map((item) => {
                  const isSelected = selectedTags.includes(item.tag);
                  const posPct = (item.positive / item.count) * 100;
                  const neuPct = (item.neutral / item.count) * 100;
                  const negPct = (item.negative / item.count) * 100;

                  return (
                    <button
                      key={item.tag}
                      type="button"
                      role="listitem"
                      data-testid="mood-dist-row"
                      data-tag={item.tag}
                      aria-pressed={isSelected}
                      aria-label={`${item.tag}: ${item.count} ${
                        item.count === 1 ? "entry" : "entries"
                      }, ${item.mentionSharePct}% of mood tags (${item.positive} positive, ${item.neutral} neutral, ${item.negative} negative). Click to ${
                        isSelected ? "clear" : "filter by"
                      } this tag.`}
                      onClick={() => onToggleTag(item.tag)}
                      onMouseEnter={() => setHoveredTag(item.tag)}
                      onMouseLeave={() => setHoveredTag(null)}
                      onFocus={() => setHoveredTag(item.tag)}
                      onBlur={() => setHoveredTag(null)}
                      className={`w-full flex items-center gap-2.5 px-2 py-1 rounded-lg transition-colors cursor-pointer text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40 ${
                        isSelected
                          ? "bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-200"
                          : "hover:bg-gray-50 dark:hover:bg-neutral-900/70 text-neutral-700 dark:text-neutral-300"
                      }`}
                    >
                      <span
                        className={`w-24 sm:w-28 shrink-0 font-mono text-[11px] truncate ${
                          isSelected
                            ? "font-semibold text-emerald-700 dark:text-emerald-300"
                            : ""
                        }`}
                      >
                        {item.tag}
                      </span>

                      <div
                        aria-hidden="true"
                        className="flex-1 h-2 rounded-full bg-gray-100 dark:bg-neutral-900 overflow-hidden"
                      >
                        <div
                          data-preserve-sentiment="true"
                          style={{ width: `${Math.max(4, item.barWidthPct)}%` }}
                          className="h-full flex rounded-full overflow-hidden transition-all duration-200"
                        >
                          {item.positive > 0 && (
                            <span
                              style={{ width: `${posPct}%` }}
                              className="h-full bg-emerald-500 dark:bg-emerald-400"
                            />
                          )}
                          {item.neutral > 0 && (
                            <span
                              style={{ width: `${neuPct}%` }}
                              className="h-full bg-slate-400 dark:bg-neutral-500"
                            />
                          )}
                          {item.negative > 0 && (
                            <span
                              style={{ width: `${negPct}%` }}
                              className="h-full bg-rose-500 dark:bg-rose-400"
                            />
                          )}
                        </div>
                      </div>

                      <span className="w-16 shrink-0 text-right font-mono tabular-nums text-[11px] text-neutral-500 dark:text-neutral-400 whitespace-nowrap">
                        {item.count} · {item.mentionSharePct}%
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Footer: Sentiment Key, Untagged Count & Expand All Toggle */}
              <div className="pt-2 border-t border-gray-100 dark:border-neutral-800/70 flex flex-wrap items-center justify-between gap-2 text-[10px] text-neutral-400 dark:text-neutral-500">
                <div
                  data-preserve-sentiment="true"
                  className="flex items-center gap-3"
                >
                  <span className="inline-flex items-center gap-1">
                    <span
                      aria-hidden="true"
                      className="w-2 h-2 rounded-[2px] bg-emerald-500 dark:bg-emerald-400 shrink-0"
                    />
                    <span>Positive</span>
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span
                      aria-hidden="true"
                      className="w-2 h-2 rounded-[2px] bg-slate-400 dark:bg-neutral-500 shrink-0"
                    />
                    <span>Neutral</span>
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span
                      aria-hidden="true"
                      className="w-2 h-2 rounded-[2px] bg-rose-500 dark:bg-rose-400 shrink-0"
                    />
                    <span>Negative</span>
                  </span>
                </div>

                <div className="flex items-center gap-2.5 font-mono tabular-nums">
                  {summary.untaggedEntryCount > 0 && (
                    <span>{summary.untaggedEntryCount} untagged</span>
                  )}

                  {summary.uniqueTagCount > DEFAULT_TAG_LIMIT && (
                    <button
                      type="button"
                      data-testid="mood-tag-distribution-show-all"
                      onClick={() => setShowAllTags((prev) => !prev)}
                      className="font-sans font-medium text-[11px] text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer whitespace-nowrap"
                    >
                      {showAllTags
                        ? "Show top 5"
                        : `+${summary.uniqueTagCount - DEFAULT_TAG_LIMIT} more`}
                    </button>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </section>
  );
}
