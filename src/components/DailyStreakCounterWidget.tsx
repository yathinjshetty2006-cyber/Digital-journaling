import { useMemo } from "react";
import { Check, CheckCircle2, Flame, PenLine } from "lucide-react";
import { JournalEntry } from "../types";
import {
  computeDailyWellnessGoalProgress,
  computeJournalingStreak,
  getCircularProgressGeometry,
  normalizeDailyWellnessGoal,
} from "../utils";

interface DailyStreakCounterWidgetProps {
  entries: JournalEntry[];
  dailyWellnessGoal?: number;
  activeDateKey?: string | null;
  onSelectDate?: (dateKey: string) => void;
  onStartTodayEntry?: () => void;
  className?: string;
}

export default function DailyStreakCounterWidget({
  entries,
  dailyWellnessGoal = 1,
  activeDateKey,
  onSelectDate,
  onStartTodayEntry,
  className = "",
}: DailyStreakCounterWidgetProps) {
  const stats = useMemo(() => computeJournalingStreak(entries), [entries]);
  const todayGoal = useMemo(
    () =>
      computeDailyWellnessGoalProgress(
        entries,
        normalizeDailyWellnessGoal(dailyWellnessGoal)
      ),
    [entries, dailyWellnessGoal]
  );

  const activeDaysLast7 = useMemo(
    () => stats.recentDays.filter((day) => day.logged).length,
    [stats.recentDays]
  );

  const milestone = useMemo(() => {
    const next = stats.badge.nextMilestoneDays;
    if (!next) {
      return {
        percent: 100,
        centerLabel: `${stats.currentStreak}d`,
        caption: "Top tier reached",
      };
    }
    const percent =
      stats.currentStreak > 0
        ? Math.min(100, Math.max(4, Math.round((stats.currentStreak / next) * 100)))
        : 0;
    const remaining = Math.max(0, next - stats.currentStreak);
    return {
      percent,
      centerLabel: `${stats.currentStreak}/${next}`,
      caption: `${remaining} ${remaining === 1 ? "day" : "days"} to ${next}d`,
    };
  }, [stats.badge.nextMilestoneDays, stats.currentStreak]);

  const ring = getCircularProgressGeometry(milestone.percent, 52, 4.5);

  const tone = useMemo(() => {
    if (stats.loggedToday && stats.currentStreak >= 3) {
      return {
        iconBox:
          "bg-amber-50 dark:bg-amber-950/35 border-amber-200/80 dark:border-amber-800/60 text-amber-500",
        ringColor: "text-amber-500 dark:text-amber-400",
        statusColor: "text-emerald-600 dark:text-emerald-400",
      };
    }
    if (stats.loggedToday || stats.currentStreak >= 1) {
      return {
        iconBox:
          "bg-emerald-50 dark:bg-emerald-950/35 border-emerald-200/80 dark:border-emerald-800/60 text-emerald-600 dark:text-emerald-400",
        ringColor: stats.currentStreak >= 3
          ? "text-amber-500 dark:text-amber-400"
          : "text-emerald-500 dark:text-emerald-400",
        statusColor: stats.loggedToday
          ? "text-emerald-600 dark:text-emerald-400"
          : "text-amber-600 dark:text-amber-400",
      };
    }
    return {
      iconBox:
        "bg-gray-50 dark:bg-neutral-900 border-gray-200/80 dark:border-neutral-800 text-neutral-400 dark:text-neutral-500",
      ringColor: "text-neutral-300 dark:text-neutral-700",
      statusColor: "text-neutral-500 dark:text-neutral-400",
    };
  }, [stats.currentStreak, stats.loggedToday]);

  return (
    <section
      aria-label="Daily journaling habit streak counter"
      data-testid="daily-streak-counter-widget"
      className={`bg-white dark:bg-[#0E1017] p-4 sm:p-5 rounded-3xl border border-gray-100 dark:border-neutral-800/60 shadow-xs h-full flex flex-col justify-between gap-3.5 text-left ${className}`}
    >
      {/* Header + Primary Counter + Milestone Ring */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-2 flex-1">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              data-preserve-sentiment="true"
              aria-hidden="true"
              className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 ${tone.iconBox}`}
            >
              <Flame
                className={`w-4 h-4 ${stats.currentStreak >= 1 ? "fill-current opacity-90" : ""}`}
              />
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <h2 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100 tracking-tight truncate">
                  Journaling Streak
                </h2>
                <span className="text-neutral-300 dark:text-neutral-700" aria-hidden="true">
                  ·
                </span>
                <span
                  data-testid="daily-streak-badge-label"
                  data-preserve-sentiment="true"
                  className={`text-xs font-medium whitespace-nowrap ${tone.statusColor}`}
                >
                  {stats.badge.label}
                </span>
              </div>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 truncate mt-0.5">
                {stats.loggedToday
                  ? "Today's reflection recorded"
                  : stats.currentStreak > 0
                    ? "Write a reflection today to keep your streak"
                    : "Log today's reflection to begin a streak"}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1.5 pt-0.5">
            <div className="flex items-baseline gap-1.5 font-mono tabular-nums">
              <span
                data-testid="daily-streak-count"
                className="text-2xl sm:text-3xl font-bold text-neutral-900 dark:text-neutral-100 leading-none"
              >
                {stats.currentStreak}
              </span>
              <span className="text-xs font-sans font-medium text-neutral-600 dark:text-neutral-300">
                {stats.currentStreak === 1 ? "day" : "days"}
              </span>
              <span className="text-neutral-300 dark:text-neutral-700 mx-0.5" aria-hidden="true">
                ·
              </span>
              <span
                data-testid="daily-streak-best"
                className="text-xs text-neutral-500 dark:text-neutral-400 whitespace-nowrap"
              >
                Best {stats.longestStreak}d
              </span>
            </div>

            {stats.loggedToday ? (
              <span
                data-testid="daily-streak-today-status"
                data-preserve-sentiment="true"
                className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400 whitespace-nowrap shrink-0"
              >
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {todayGoal.entriesToday}/{todayGoal.targetEntries} today
                </span>
              </span>
            ) : (
              onStartTodayEntry && (
                <button
                  type="button"
                  onClick={onStartTodayEntry}
                  data-testid="daily-streak-log-today-button"
                  className="h-8 px-3 rounded-xl border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/80 dark:bg-emerald-950/30 hover:bg-emerald-100/80 dark:hover:bg-emerald-950/50 text-xs font-medium text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40"
                >
                  <PenLine className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Log Today</span>
                </button>
              )
            )}
          </div>
        </div>

        {/* Circular Milestone Progress Ring */}
        <div
          className="flex flex-col items-center gap-1 shrink-0"
          title={milestone.caption}
        >
          <div
            role="progressbar"
            aria-label={`Streak milestone progress: ${milestone.caption}`}
            aria-valuenow={ring.clampedPercent}
            aria-valuemin={0}
            aria-valuemax={100}
            className="relative w-[52px] h-[52px] flex items-center justify-center"
          >
            <svg
              width={ring.size}
              height={ring.size}
              viewBox={`0 0 ${ring.size} ${ring.size}`}
              aria-hidden="true"
              className="-rotate-90 block"
            >
              <circle
                cx={ring.center}
                cy={ring.center}
                r={ring.radius}
                strokeWidth={ring.strokeWidth}
                fill="transparent"
                stroke="currentColor"
                className="text-gray-200 dark:text-neutral-800"
              />
              <circle
                data-testid="daily-streak-milestone-arc"
                data-preserve-sentiment="true"
                cx={ring.center}
                cy={ring.center}
                r={ring.radius}
                strokeWidth={ring.strokeWidth}
                fill="transparent"
                stroke="currentColor"
                strokeLinecap="round"
                strokeDasharray={ring.circumference}
                strokeDashoffset={ring.strokeDashoffset}
                className={`transition-[stroke-dashoffset] duration-300 ease-out motion-reduce:transition-none ${tone.ringColor}`}
              />
            </svg>
            <span
              data-testid="daily-streak-milestone-value"
              className="absolute inset-0 flex items-center justify-center text-[10px] font-mono font-bold tabular-nums text-neutral-800 dark:text-neutral-100 pointer-events-none select-none"
            >
              {milestone.centerLabel}
            </span>
          </div>
          <span className="text-[10px] font-mono tabular-nums text-neutral-400 dark:text-neutral-500 whitespace-nowrap">
            {milestone.caption}
          </span>
        </div>
      </div>

      {/* Bottom 7-Day Habit Consistency Strip */}
      <div className="pt-3 border-t border-gray-100 dark:border-neutral-800/80 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs text-neutral-500 dark:text-neutral-400 font-mono tabular-nums whitespace-nowrap">
          <span>{activeDaysLast7}/7 this week</span>
          <span className="text-neutral-300 dark:text-neutral-700" aria-hidden="true">
            ·
          </span>
          <span>
            {stats.totalActiveDays} {stats.totalActiveDays === 1 ? "day" : "days"} total
          </span>
        </div>

        <div
          data-testid="daily-streak-week-strip"
          role="group"
          aria-label="Last 7 days journaling consistency"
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
                  data-preserve-sentiment="true"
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
                data-preserve-sentiment="true"
                aria-label={`${day.dayShort} ${day.dateKey}: ${
                  day.logged ? "logged" : "no entry"
                }`}
                title={`${day.dayShort} (${day.dateKey}) · ${
                  day.logged
                    ? "Logged"
                    : day.isToday
                      ? "No entry yet today"
                      : "No entry"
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
