import { useMemo } from "react";
import { Award, Check, Flame, Sparkles, Trophy } from "lucide-react";
import { JournalEntry } from "../types";
import { computeJournalingStreak } from "../utils";

interface JournalingStreakTrackerProps {
  entries: JournalEntry[];
  activeDateKey?: string | null;
  onSelectDate?: (dateKey: string) => void;
}

export default function JournalingStreakTracker({
  entries,
  activeDateKey,
  onSelectDate,
}: JournalingStreakTrackerProps) {
  const stats = useMemo(() => computeJournalingStreak(entries), [entries]);

  const badgeStyle = useMemo(() => {
    switch (stats.badge.id) {
      case "legend":
      case "momentum":
        return {
          Icon: Trophy,
          container:
            "bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 border-amber-300/90 dark:border-amber-700/70",
          iconColor: "text-amber-600 dark:text-amber-400",
        };
      case "week":
      case "builder":
        return {
          Icon: Award,
          container:
            "bg-amber-50/80 dark:bg-amber-950/30 text-amber-700 dark:text-amber-300 border-amber-200/90 dark:border-amber-800/60",
          iconColor: "text-amber-500 dark:text-amber-400",
        };
      case "spark":
        return stats.loggedToday
          ? {
              Icon: Flame,
              container:
                "bg-emerald-50 dark:bg-emerald-950/35 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/70",
              iconColor: "text-emerald-600 dark:text-emerald-400",
            }
          : {
              Icon: Flame,
              container:
                "bg-amber-50/70 dark:bg-amber-950/25 text-amber-700 dark:text-amber-300 border-amber-200/80 dark:border-amber-800/60",
              iconColor: "text-amber-500 dark:text-amber-400",
            };
      default:
        return {
          Icon: Sparkles,
          container:
            "bg-gray-50 dark:bg-neutral-900 text-neutral-500 dark:text-neutral-400 border-gray-200/80 dark:border-neutral-800",
          iconColor: "text-neutral-400 dark:text-neutral-500",
        };
    }
  }, [stats.badge.id, stats.loggedToday]);

  const BadgeIcon = badgeStyle.Icon;

  const progressPct = useMemo(() => {
    const next = stats.badge.nextMilestoneDays;
    if (!next) return 100;
    const prev = stats.badge.minDays;
    if (next <= prev) return 100;
    return Math.min(
      100,
      Math.max(0, Math.round(((stats.currentStreak - prev) / (next - prev)) * 100))
    );
  }, [stats.badge.minDays, stats.badge.nextMilestoneDays, stats.currentStreak]);

  const daysToNext =
    stats.badge.nextMilestoneDays !== null
      ? Math.max(0, stats.badge.nextMilestoneDays - stats.currentStreak)
      : 0;

  return (
    <section
      aria-label="Journaling streak tracker"
      data-testid="journaling-streak-tracker"
      className="bg-white dark:bg-[#0E1017] rounded-2xl p-3.5 border border-gray-100 dark:border-neutral-800/80 space-y-2.5"
    >
      {/* Top Summary Row: Consecutive Days + Motivational Badge */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            data-preserve-sentiment="true"
            className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 border ${
              stats.currentStreak >= 3
                ? "bg-amber-50 dark:bg-amber-950/35 border-amber-200/80 dark:border-amber-800/60 text-amber-500"
                : stats.currentStreak >= 1
                ? "bg-emerald-50 dark:bg-emerald-950/35 border-emerald-200/80 dark:border-emerald-800/60 text-emerald-600 dark:text-emerald-400"
                : "bg-gray-50 dark:bg-neutral-900 border-gray-200/80 dark:border-neutral-800 text-neutral-400 dark:text-neutral-500"
            }`}
            aria-hidden="true"
          >
            <Flame
              className={`w-4 h-4 ${
                stats.currentStreak >= 1 ? "fill-current opacity-90" : ""
              }`}
            />
          </div>

          <div className="min-w-0">
            <div className="flex items-baseline gap-1.5">
              <span
                data-testid="journaling-streak-count"
                className="text-base font-bold font-mono tabular-nums text-neutral-900 dark:text-neutral-100 leading-none"
              >
                {stats.currentStreak}
              </span>
              <span className="text-xs font-semibold text-neutral-700 dark:text-neutral-200 truncate">
                Day Streak
              </span>
            </div>
            <p className="text-[11px] text-neutral-400 dark:text-neutral-500 font-mono tabular-nums mt-0.5 truncate">
              Best {stats.longestStreak}d
              <span aria-hidden="true"> · </span>
              {stats.totalActiveDays}{" "}
              {stats.totalActiveDays === 1 ? "active day" : "active days"}
            </p>
          </div>
        </div>

        {/* Motivational Milestone Badge */}
        <span
          data-testid="journaling-streak-badge"
          data-preserve-sentiment="true"
          title={
            daysToNext > 0
              ? `${daysToNext} more consecutive ${
                  daysToNext === 1 ? "day" : "days"
                } to reach the ${stats.badge.nextMilestoneDays}-day milestone`
              : "Highest journaling consistency tier unlocked"
          }
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[10px] font-semibold whitespace-nowrap shrink-0 ${badgeStyle.container}`}
        >
          <BadgeIcon
            className={`w-3 h-3 shrink-0 ${badgeStyle.iconColor}`}
            aria-hidden="true"
          />
          <span>{stats.badge.label}</span>
        </span>
      </div>

      {/* Milestone Progress Hairline (when working toward next tier) */}
      {stats.badge.nextMilestoneDays !== null && stats.currentStreak > 0 && (
        <div className="space-y-1">
          <div
            aria-hidden="true"
            className="h-1 w-full rounded-full bg-gray-100 dark:bg-neutral-900 overflow-hidden"
          >
            <div
              data-preserve-sentiment="true"
              style={{ width: `${Math.max(8, progressPct)}%` }}
              className={`h-full rounded-full transition-all duration-300 ${
                stats.currentStreak >= 3
                  ? "bg-amber-500 dark:bg-amber-400"
                  : "bg-emerald-500 dark:bg-emerald-400"
              }`}
            />
          </div>
          <p className="text-[10px] text-neutral-400 dark:text-neutral-500 font-mono tabular-nums">
            {daysToNext} {daysToNext === 1 ? "day" : "days"} to{" "}
            {stats.badge.nextMilestoneDays}-day badge
          </p>
        </div>
      )}

      {/* Last 7 Days Activity Strip */}
      <div className="pt-2 border-t border-gray-100 dark:border-neutral-800/70 flex items-center justify-between gap-2">
        <span className="text-[10px] font-medium text-neutral-400 dark:text-neutral-500 whitespace-nowrap">
          Last 7 days
        </span>

        <div
          data-testid="journaling-streak-week"
          role="group"
          aria-label="Journaling activity over the last 7 days"
          className="flex items-center gap-1"
        >
          {stats.recentDays.map((day) => {
            const isDateFiltered = activeDateKey === day.dateKey;
            const dayInitial = day.dayShort.slice(0, 1);

            if (day.logged && onSelectDate) {
              return (
                <button
                  key={day.dateKey}
                  type="button"
                  onClick={() => onSelectDate(day.dateKey)}
                  aria-pressed={isDateFiltered}
                  aria-label={`${day.dayShort} ${day.dateKey}: logged. Click to filter entries from this day.`}
                  title={`${day.dayShort} (${day.dateKey}) · Logged — click to filter`}
                  className={`w-6 h-6 rounded-lg text-[10px] font-mono inline-flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40 ${
                    isDateFiltered
                      ? "bg-emerald-700 dark:bg-emerald-400 text-white dark:text-neutral-950 font-bold ring-2 ring-emerald-500/40"
                      : day.isToday
                      ? "bg-emerald-600 dark:bg-emerald-500 text-white dark:text-neutral-950 font-semibold ring-2 ring-emerald-500/30"
                      : "bg-emerald-500/90 dark:bg-emerald-500/80 text-white dark:text-neutral-950 font-semibold hover:bg-emerald-600"
                  }`}
                >
                  {isDateFiltered ? (
                    <Check className="w-3 h-3 stroke-[2.75]" aria-hidden="true" />
                  ) : (
                    dayInitial
                  )}
                </button>
              );
            }

            return (
              <div
                key={day.dateKey}
                aria-label={`${day.dayShort} ${day.dateKey}: ${
                  day.logged ? "logged" : "no entry"
                }`}
                title={`${day.dayShort} (${day.dateKey}) · ${
                  day.logged ? "Logged" : day.isToday ? "No entry yet today" : "No entry"
                }`}
                className={`w-6 h-6 rounded-lg text-[10px] font-mono inline-flex items-center justify-center select-none ${
                  day.logged
                    ? "bg-emerald-600 dark:bg-emerald-500 text-white dark:text-neutral-950 font-semibold"
                    : day.isToday
                    ? "bg-gray-50 dark:bg-neutral-900 text-neutral-600 dark:text-neutral-300 border border-dashed border-emerald-400/80 dark:border-emerald-600/70 font-semibold"
                    : "bg-gray-50 dark:bg-neutral-900 text-neutral-400 dark:text-neutral-600 border border-gray-100 dark:border-neutral-800/80"
                }`}
              >
                {dayInitial}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
