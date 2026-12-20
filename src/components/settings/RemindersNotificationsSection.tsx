import React, { useMemo, useState } from "react";
import {
  Bell,
  BellOff,
  BellRing,
  BookOpen,
  CheckCircle2,
  Clock,
  MoonStar,
  Send,
  ShieldCheck,
  Smile,
} from "lucide-react";
import {
  AppSettings,
  NotificationReminderSettings,
  ReminderChannel,
  ReminderWeekday,
} from "../../types";
import {
  ALL_WEEKDAYS,
  WEEKDAY_LABELS,
  WEEKDAY_WORKDAYS,
  computeNextReminderLabel,
  formatReminderTime12h,
  normalizeNotificationReminders,
} from "../../reminders";

interface RemindersNotificationsSectionProps {
  settings: AppSettings;
  onUpdateSetting: <K extends keyof AppSettings>(
    key: K,
    value: AppSettings[K]
  ) => void;
  hasCheckedInToday?: boolean;
  hasJournaledToday?: boolean;
  onTriggerTestReminder?: (kind: "mood" | "journal") => void;
}

const CHANNEL_OPTIONS: {
  id: ReminderChannel;
  label: string;
  desc: string;
}[] = [
  {
    id: "in-app",
    label: "In-App Banner",
    desc: "Quiet reminder banner inside the workspace",
  },
  {
    id: "browser",
    label: "Browser Alerts",
    desc: "Desktop OS notification when permission is granted",
  },
  {
    id: "both",
    label: "Both",
    desc: "Show workspace banner and desktop notification",
  },
];

const MOOD_TIME_PRESETS = ["08:00", "09:00", "13:00"];
const JOURNAL_TIME_PRESETS = ["19:00", "20:00", "21:30"];

type BrowserPermissionState = NotificationPermission | "unsupported";

function getBrowserNotificationPermission(): BrowserPermissionState {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return "unsupported";
  }
  return window.Notification.permission;
}

export default function RemindersNotificationsSection({
  settings,
  onUpdateSetting,
  hasCheckedInToday = false,
  hasJournaledToday = false,
  onTriggerTestReminder,
}: RemindersNotificationsSectionProps) {
  const reminders = useMemo(
    () => normalizeNotificationReminders(settings.reminders),
    [settings.reminders]
  );

  const [permissionState, setPermissionState] = useState<BrowserPermissionState>(
    () => getBrowserNotificationPermission()
  );
  const [testFeedback, setTestFeedback] = useState<string | null>(null);

  const updateReminders = (patch: Partial<NotificationReminderSettings>) => {
    const next = normalizeNotificationReminders({
      ...reminders,
      ...patch,
    });
    onUpdateSetting("reminders", next);
  };

  const toggleWeekday = (
    field: "moodCheckInDays" | "journalReflectionDays",
    day: ReminderWeekday
  ) => {
    const current = reminders[field];
    const exists = current.includes(day);
    const next = exists
      ? current.filter((d) => d !== day)
      : [...current, day].sort((a, b) => a - b);
    updateReminders({ [field]: next });
  };

  const handleRequestBrowserPermission = async () => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      setPermissionState("unsupported");
      return;
    }
    try {
      const result = await window.Notification.requestPermission();
      setPermissionState(result);
    } catch {
      setPermissionState(getBrowserNotificationPermission());
    }
  };

  const handleSendTestReminder = () => {
    const targetKind: "mood" | "journal" = reminders.moodCheckInEnabled
      ? "mood"
      : "journal";

    onTriggerTestReminder?.(targetKind);

    if (
      (reminders.deliveryChannel === "browser" ||
        reminders.deliveryChannel === "both") &&
      typeof window !== "undefined" &&
      "Notification" in window &&
      window.Notification.permission === "granted"
    ) {
      try {
        new window.Notification(
          targetKind === "mood"
            ? "Daily Mood Check-In Reminder"
            : "Daily Reflection Habit Reminder",
          {
            body:
              targetKind === "mood"
                ? "Test alert: Take a moment to record how you are arriving today."
                : "Test alert: Capture a quick reflection to keep your streak moving.",
          }
        );
      } catch {
        // Ignore notification construction failure inside restricted contexts
      }
    }

    setTestFeedback(
      `Test ${targetKind === "mood" ? "mood check-in" : "reflection"} reminder triggered`
    );
    window.setTimeout(() => setTestFeedback(null), 2600);
  };

  const nextMoodLabel = useMemo(
    () =>
      computeNextReminderLabel(
        reminders.moodCheckInEnabled,
        reminders.moodCheckInTime,
        reminders.moodCheckInDays
      ),
    [
      reminders.moodCheckInEnabled,
      reminders.moodCheckInTime,
      reminders.moodCheckInDays,
    ]
  );

  const nextJournalLabel = useMemo(
    () =>
      computeNextReminderLabel(
        reminders.journalReflectionEnabled,
        reminders.journalReflectionTime,
        reminders.journalReflectionDays
      ),
    [
      reminders.journalReflectionEnabled,
      reminders.journalReflectionTime,
      reminders.journalReflectionDays,
    ]
  );

  const needsBrowserPermission =
    reminders.deliveryChannel === "browser" ||
    reminders.deliveryChannel === "both";

  return (
    <div
      data-testid="settings-reminders-section"
      className="space-y-6 text-left"
    >
      {/* 1. Delivery Channel & Browser Permission Card */}
      <div className="bg-white dark:bg-[#0E1017] p-5 rounded-3xl border border-gray-100 dark:border-neutral-800/60 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-gray-100 dark:border-neutral-800/70">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-emerald-500" aria-hidden="true" />
            <div>
              <h3 className="text-xs font-bold text-neutral-900 dark:text-neutral-100 uppercase tracking-wider">
                Reminder Delivery & Alerts
              </h3>
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5">
                Choose how daily check-in and reflection nudges reach you on this device.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {testFeedback && (
              <span
                data-testid="test-reminder-feedback"
                data-preserve-sentiment="true"
                className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400"
              >
                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{testFeedback}</span>
              </span>
            )}
            <button
              type="button"
              data-testid="send-test-reminder-btn"
              onClick={handleSendTestReminder}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-gray-200 dark:border-neutral-800 bg-gray-50 dark:bg-neutral-900 hover:border-emerald-400 dark:hover:border-emerald-600 text-xs font-semibold text-neutral-700 dark:text-neutral-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Send className="w-3.5 h-3.5 text-emerald-500" aria-hidden="true" />
              <span>Send Test Reminder</span>
            </button>
          </div>
        </div>

        <div
          role="radiogroup"
          aria-label="Reminder delivery channel"
          className="grid grid-cols-1 sm:grid-cols-3 gap-2.5"
        >
          {CHANNEL_OPTIONS.map((opt) => {
            const isSelected = reminders.deliveryChannel === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                data-testid={`reminder-channel-${opt.id}`}
                onClick={() => updateReminders({ deliveryChannel: opt.id })}
                className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer space-y-1 ${
                  isSelected
                    ? "bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-500 dark:border-emerald-600 ring-1 ring-emerald-500/30"
                    : "bg-gray-50/70 dark:bg-neutral-900/70 border-gray-200/80 dark:border-neutral-800 hover:border-gray-300 dark:hover:border-neutral-700"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`text-xs font-bold ${
                      isSelected
                        ? "text-emerald-800 dark:text-emerald-200"
                        : "text-neutral-800 dark:text-neutral-100"
                    }`}
                  >
                    {opt.label}
                  </span>
                </div>
                <p className="text-[10px] text-neutral-500 dark:text-neutral-400 leading-snug">
                  {opt.desc}
                </p>
              </button>
            );
          })}
        </div>

        {/* Browser Permission Row */}
        <div className="pt-3 border-t border-gray-100 dark:border-neutral-800/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2">
            {permissionState === "granted" ? (
              <ShieldCheck
                data-preserve-sentiment="true"
                className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5"
                aria-hidden="true"
              />
            ) : (
              <BellRing
                className="w-4 h-4 text-neutral-400 shrink-0 mt-0.5"
                aria-hidden="true"
              />
            )}
            <div>
              <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-200 block">
                Browser Desktop Notification Permission
              </span>
              <span className="text-[10px] text-neutral-500 dark:text-neutral-400 mt-0.5 block">
                {permissionState === "granted"
                  ? "Granted · Desktop alerts can fire while this tab is open."
                  : permissionState === "denied"
                    ? "Blocked in browser settings · In-app banners remain active."
                    : permissionState === "unsupported"
                      ? "Desktop notifications are unavailable in this browser; in-app banners will be used."
                      : needsBrowserPermission
                        ? "Permission needed so browser alerts can notify you at scheduled times."
                        : "Optional · Grant permission anytime if you enable Browser Alerts."}
              </span>
            </div>
          </div>

          {permissionState === "default" && (
            <button
              type="button"
              data-testid="enable-browser-notifications-btn"
              onClick={handleRequestBrowserPermission}
              className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Enable Browser Alerts
            </button>
          )}
          {permissionState === "granted" && (
            <span
              data-preserve-sentiment="true"
              className="text-[11px] font-mono font-semibold text-emerald-600 dark:text-emerald-400 whitespace-nowrap shrink-0"
            >
              Permission Granted
            </span>
          )}
          {permissionState === "denied" && (
            <span
              data-preserve-sentiment="true"
              className="text-[11px] font-mono font-semibold text-amber-600 dark:text-amber-400 whitespace-nowrap shrink-0"
            >
              Blocked in Browser
            </span>
          )}
        </div>
      </div>

      {/* 2. Daily Mood Check-In Reminder Card */}
      <div
        data-testid="mood-checkin-reminder-card"
        className="bg-white dark:bg-[#0E1017] p-5 rounded-3xl border border-gray-100 dark:border-neutral-800/60 shadow-xs space-y-4"
      >
        <div className="flex items-start justify-between gap-4 pb-3 border-b border-gray-100 dark:border-neutral-800/70">
          <div className="flex items-start gap-2.5">
            <span className="p-2 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 shrink-0">
              <Smile className="w-4 h-4" aria-hidden="true" />
            </span>
            <div>
              <h4 className="text-xs font-bold text-neutral-900 dark:text-neutral-100 uppercase tracking-wider">
                Daily Mood Check-In Reminder
              </h4>
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5">
                Nudge to record your core emotional state and intensity upon starting your day.
              </p>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono tabular-nums text-neutral-500 dark:text-neutral-400">
                <span>Next: {nextMoodLabel}</span>
                <span aria-hidden="true">·</span>
                <span
                  data-preserve-sentiment="true"
                  className={
                    hasCheckedInToday
                      ? "text-emerald-600 dark:text-emerald-400"
                      : "text-neutral-500 dark:text-neutral-400"
                  }
                >
                  {hasCheckedInToday ? "Checked in today" : "Pending today"}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={reminders.moodCheckInEnabled}
            aria-label="Enable daily mood check-in reminder"
            data-testid="toggle-mood-reminder"
            onClick={() =>
              updateReminders({
                moodCheckInEnabled: !reminders.moodCheckInEnabled,
              })
            }
            className={`w-11 h-6 rounded-full transition-colors p-1 cursor-pointer relative shrink-0 ${
              reminders.moodCheckInEnabled
                ? "bg-emerald-600"
                : "bg-neutral-300 dark:bg-neutral-700"
            }`}
          >
            <span
              className={`block w-4 h-4 rounded-full bg-white transition-transform ${
                reminders.moodCheckInEnabled ? "translate-x-5" : "translate-x-0"
              }`}
            />
          </button>
        </div>

        <div
          className={`space-y-4 transition-opacity ${
            reminders.moodCheckInEnabled ? "opacity-100" : "opacity-55"
          }`}
        >
          {/* Time Picker + Quick Presets */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <label
              htmlFor="mood-reminder-time-input"
              className="text-xs font-semibold text-neutral-800 dark:text-neutral-200 flex items-center gap-1.5"
            >
              <Clock className="w-3.5 h-3.5 text-neutral-400" aria-hidden="true" />
              <span>Check-In Time</span>
            </label>

            <div className="flex flex-wrap items-center gap-1.5">
              {MOOD_TIME_PRESETS.map((preset) => {
                const isActive = reminders.moodCheckInTime === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    disabled={!reminders.moodCheckInEnabled}
                    onClick={() => updateReminders({ moodCheckInTime: preset })}
                    className={`px-2.5 py-1 rounded-lg border text-[11px] font-mono tabular-nums transition-colors cursor-pointer disabled:cursor-not-allowed whitespace-nowrap shrink-0 ${
                      isActive
                        ? "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500 text-emerald-700 dark:text-emerald-300 font-semibold"
                        : "bg-gray-50 dark:bg-neutral-900 border-gray-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300 hover:border-emerald-300"
                    }`}
                  >
                    {formatReminderTime12h(preset)}
                  </button>
                );
              })}

              <input
                id="mood-reminder-time-input"
                data-testid="mood-reminder-time-input"
                type="time"
                disabled={!reminders.moodCheckInEnabled}
                value={reminders.moodCheckInTime}
                onChange={(e) =>
                  updateReminders({ moodCheckInTime: e.target.value })
                }
                className="px-2.5 py-1 rounded-lg bg-gray-50 dark:bg-neutral-900 border border-gray-200 dark:border-neutral-800 text-xs font-mono tabular-nums text-neutral-800 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 disabled:cursor-not-allowed"
              />
            </div>
          </div>

          {/* Weekday Schedule */}
          <div className="pt-3 border-t border-gray-100 dark:border-neutral-800/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-200 block">
                Active Days
              </span>
              <div className="flex items-center gap-2 text-[10px]">
                <button
                  type="button"
                  disabled={!reminders.moodCheckInEnabled}
                  onClick={() =>
                    updateReminders({ moodCheckInDays: [...ALL_WEEKDAYS] })
                  }
                  className="text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer disabled:cursor-not-allowed"
                >
                  Every day
                </button>
                <span className="text-neutral-300 dark:text-neutral-700">·</span>
                <button
                  type="button"
                  disabled={!reminders.moodCheckInEnabled}
                  onClick={() =>
                    updateReminders({ moodCheckInDays: [...WEEKDAY_WORKDAYS] })
                  }
                  className="text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer disabled:cursor-not-allowed"
                >
                  Weekdays
                </button>
              </div>
            </div>

            <div className="flex items-center gap-1.5" role="group" aria-label="Mood check-in active weekdays">
              {WEEKDAY_LABELS.map((item) => {
                const isSelected = reminders.moodCheckInDays.includes(item.day);
                return (
                  <button
                    key={item.day}
                    type="button"
                    disabled={!reminders.moodCheckInEnabled}
                    aria-pressed={isSelected}
                    aria-label={`Mood check-in on ${item.short}`}
                    data-testid={`mood-day-${item.day}`}
                    onClick={() => toggleWeekday("moodCheckInDays", item.day)}
                    className={`w-8 h-8 rounded-xl border text-[11px] font-mono font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed shrink-0 ${
                      isSelected
                        ? "bg-emerald-600 border-emerald-600 text-white"
                        : "bg-gray-50 dark:bg-neutral-900 border-gray-200 dark:border-neutral-800 text-neutral-500 dark:text-neutral-400 hover:border-emerald-300"
                    }`}
                  >
                    {item.letter}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* 3. Daily Reflection Habit Reminder Card */}
      <div
        data-testid="journal-habit-reminder-card"
        className="bg-white dark:bg-[#0E1017] p-5 rounded-3xl border border-gray-100 dark:border-neutral-800/60 shadow-xs space-y-4"
      >
        <div className="flex items-start justify-between gap-4 pb-3 border-b border-gray-100 dark:border-neutral-800/70">
          <div className="flex items-start gap-2.5">
            <span className="p-2 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 shrink-0">
              <BookOpen className="w-4 h-4" aria-hidden="true" />
            </span>
            <div>
              <h4 className="text-xs font-bold text-neutral-900 dark:text-neutral-100 uppercase tracking-wider">
                Daily Reflection Habit Reminder
              </h4>
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5">
                Evening or scheduled prompt to write a reflection entry and protect your daily streak.
              </p>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono tabular-nums text-neutral-500 dark:text-neutral-400">
                <span>Next: {nextJournalLabel}</span>
                <span aria-hidden="true">·</span>
                <span
                  data-preserve-sentiment="true"
                  className={
                    hasJournaledToday
                      ? "text-emerald-600 dark:text-emerald-400"
                      : "text-neutral-500 dark:text-neutral-400"
                  }
                >
                  {hasJournaledToday ? "Reflected today" : "Pending today"}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={reminders.journalReflectionEnabled}
            aria-label="Enable daily reflection habit reminder"
            data-testid="toggle-journal-reminder"
            onClick={() =>
              updateReminders({
                journalReflectionEnabled: !reminders.journalReflectionEnabled,
              })
            }
            className={`w-11 h-6 rounded-full transition-colors p-1 cursor-pointer relative shrink-0 ${
              reminders.journalReflectionEnabled
                ? "bg-emerald-600"
                : "bg-neutral-300 dark:bg-neutral-700"
            }`}
          >
            <span
              className={`block w-4 h-4 rounded-full bg-white transition-transform ${
                reminders.journalReflectionEnabled
                  ? "translate-x-5"
                  : "translate-x-0"
              }`}
            />
          </button>
        </div>

        <div
          className={`space-y-4 transition-opacity ${
            reminders.journalReflectionEnabled ? "opacity-100" : "opacity-55"
          }`}
        >
          {/* Time Picker + Quick Presets */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <label
              htmlFor="journal-reminder-time-input"
              className="text-xs font-semibold text-neutral-800 dark:text-neutral-200 flex items-center gap-1.5"
            >
              <Clock className="w-3.5 h-3.5 text-neutral-400" aria-hidden="true" />
              <span>Reflection Time</span>
            </label>

            <div className="flex flex-wrap items-center gap-1.5">
              {JOURNAL_TIME_PRESETS.map((preset) => {
                const isActive = reminders.journalReflectionTime === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    disabled={!reminders.journalReflectionEnabled}
                    onClick={() =>
                      updateReminders({ journalReflectionTime: preset })
                    }
                    className={`px-2.5 py-1 rounded-lg border text-[11px] font-mono tabular-nums transition-colors cursor-pointer disabled:cursor-not-allowed whitespace-nowrap shrink-0 ${
                      isActive
                        ? "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500 text-emerald-700 dark:text-emerald-300 font-semibold"
                        : "bg-gray-50 dark:bg-neutral-900 border-gray-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300 hover:border-emerald-300"
                    }`}
                  >
                    {formatReminderTime12h(preset)}
                  </button>
                );
              })}

              <input
                id="journal-reminder-time-input"
                data-testid="journal-reminder-time-input"
                type="time"
                disabled={!reminders.journalReflectionEnabled}
                value={reminders.journalReflectionTime}
                onChange={(e) =>
                  updateReminders({ journalReflectionTime: e.target.value })
                }
                className="px-2.5 py-1 rounded-lg bg-gray-50 dark:bg-neutral-900 border border-gray-200 dark:border-neutral-800 text-xs font-mono tabular-nums text-neutral-800 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 disabled:cursor-not-allowed"
              />
            </div>
          </div>

          {/* Weekday Schedule */}
          <div className="pt-3 border-t border-gray-100 dark:border-neutral-800/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-200 block">
                Active Days
              </span>
              <div className="flex items-center gap-2 text-[10px]">
                <button
                  type="button"
                  disabled={!reminders.journalReflectionEnabled}
                  onClick={() =>
                    updateReminders({
                      journalReflectionDays: [...ALL_WEEKDAYS],
                    })
                  }
                  className="text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer disabled:cursor-not-allowed"
                >
                  Every day
                </button>
                <span className="text-neutral-300 dark:text-neutral-700">·</span>
                <button
                  type="button"
                  disabled={!reminders.journalReflectionEnabled}
                  onClick={() =>
                    updateReminders({
                      journalReflectionDays: [...WEEKDAY_WORKDAYS],
                    })
                  }
                  className="text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer disabled:cursor-not-allowed"
                >
                  Weekdays
                </button>
              </div>
            </div>

            <div className="flex items-center gap-1.5" role="group" aria-label="Reflection habit active weekdays">
              {WEEKDAY_LABELS.map((item) => {
                const isSelected = reminders.journalReflectionDays.includes(
                  item.day
                );
                return (
                  <button
                    key={item.day}
                    type="button"
                    disabled={!reminders.journalReflectionEnabled}
                    aria-pressed={isSelected}
                    aria-label={`Journal reflection on ${item.short}`}
                    data-testid={`journal-day-${item.day}`}
                    onClick={() =>
                      toggleWeekday("journalReflectionDays", item.day)
                    }
                    className={`w-8 h-8 rounded-xl border text-[11px] font-mono font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed shrink-0 ${
                      isSelected
                        ? "bg-emerald-600 border-emerald-600 text-white"
                        : "bg-gray-50 dark:bg-neutral-900 border-gray-200 dark:border-neutral-800 text-neutral-500 dark:text-neutral-400 hover:border-emerald-300"
                    }`}
                  >
                    {item.letter}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* 4. Smart Rules & Quiet Hours Card */}
      <div className="bg-white dark:bg-[#0E1017] p-5 rounded-3xl border border-gray-100 dark:border-neutral-800/60 shadow-xs space-y-4">
        <div className="flex items-center gap-2 pb-3 border-b border-gray-100 dark:border-neutral-800/70">
          <MoonStar className="w-4 h-4 text-emerald-500" aria-hidden="true" />
          <h4 className="text-xs font-bold text-neutral-900 dark:text-neutral-100 uppercase tracking-wider">
            Smart Rules & Quiet Hours
          </h4>
        </div>

        {/* Skip when already completed today */}
        <div className="flex items-center justify-between gap-4">
          <div>
            <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-200 block">
              Skip Reminder If Already Completed Today
            </span>
            <span className="text-[10px] text-neutral-500 dark:text-neutral-400 mt-0.5 block">
              Suppresses mood or reflection reminders once today&apos;s entry has already been logged.
            </span>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={reminders.onlyRemindIfPending}
            aria-label="Skip reminder if already completed today"
            data-testid="toggle-only-remind-pending"
            onClick={() =>
              updateReminders({
                onlyRemindIfPending: !reminders.onlyRemindIfPending,
              })
            }
            className={`w-11 h-6 rounded-full transition-colors p-1 cursor-pointer relative shrink-0 ${
              reminders.onlyRemindIfPending
                ? "bg-emerald-600"
                : "bg-neutral-300 dark:bg-neutral-700"
            }`}
          >
            <span
              className={`block w-4 h-4 rounded-full bg-white transition-transform ${
                reminders.onlyRemindIfPending ? "translate-x-5" : "translate-x-0"
              }`}
            />
          </button>
        </div>

        <div className="h-[1px] bg-gray-100 dark:bg-neutral-800/70" />

        {/* Quiet Hours */}
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-start gap-2">
              {reminders.quietHoursEnabled ? (
                <BellOff className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" aria-hidden="true" />
              ) : (
                <Clock className="w-3.5 h-3.5 text-neutral-400 shrink-0 mt-0.5" aria-hidden="true" />
              )}
              <div>
                <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-200 block">
                  Quiet Hours Window
                </span>
                <span className="text-[10px] text-neutral-500 dark:text-neutral-400 mt-0.5 block">
                  {reminders.quietHoursEnabled
                    ? `Silenced from ${formatReminderTime12h(reminders.quietHoursStart)} to ${formatReminderTime12h(reminders.quietHoursEnd)}`
                    : "Pause all reminder banners and notifications during restful hours."}
                </span>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={reminders.quietHoursEnabled}
              aria-label="Enable quiet hours"
              data-testid="toggle-quiet-hours"
              onClick={() =>
                updateReminders({
                  quietHoursEnabled: !reminders.quietHoursEnabled,
                })
              }
              className={`w-11 h-6 rounded-full transition-colors p-1 cursor-pointer relative shrink-0 ${
                reminders.quietHoursEnabled
                  ? "bg-emerald-600"
                  : "bg-neutral-300 dark:bg-neutral-700"
              }`}
            >
              <span
                className={`block w-4 h-4 rounded-full bg-white transition-transform ${
                  reminders.quietHoursEnabled
                    ? "translate-x-5"
                    : "translate-x-0"
                }`}
              />
            </button>
          </div>

          {reminders.quietHoursEnabled && (
            <div className="flex flex-wrap items-center gap-3 pl-5 pt-1">
              <div className="flex items-center gap-2">
                <label
                  htmlFor="quiet-hours-start-input"
                  className="text-[11px] font-medium text-neutral-600 dark:text-neutral-400"
                >
                  From
                </label>
                <input
                  id="quiet-hours-start-input"
                  data-testid="quiet-hours-start-input"
                  type="time"
                  value={reminders.quietHoursStart}
                  onChange={(e) =>
                    updateReminders({ quietHoursStart: e.target.value })
                  }
                  className="px-2.5 py-1 rounded-lg bg-gray-50 dark:bg-neutral-900 border border-gray-200 dark:border-neutral-800 text-xs font-mono tabular-nums text-neutral-800 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                />
              </div>

              <div className="flex items-center gap-2">
                <label
                  htmlFor="quiet-hours-end-input"
                  className="text-[11px] font-medium text-neutral-600 dark:text-neutral-400"
                >
                  Until
                </label>
                <input
                  id="quiet-hours-end-input"
                  data-testid="quiet-hours-end-input"
                  type="time"
                  value={reminders.quietHoursEnd}
                  onChange={(e) =>
                    updateReminders({ quietHoursEnd: e.target.value })
                  }
                  className="px-2.5 py-1 rounded-lg bg-gray-50 dark:bg-neutral-900 border border-gray-200 dark:border-neutral-800 text-xs font-mono tabular-nums text-neutral-800 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
