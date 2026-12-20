import { toLocalDateKey } from "./entrySearch";
import type {
  NotificationReminderSettings,
  ReminderChannel,
  ReminderWeekday,
} from "./types";

export const DISMISSED_REMINDERS_STORAGE_KEY = "dismissed_daily_reminders";

export const ALL_WEEKDAYS: readonly ReminderWeekday[] = [0, 1, 2, 3, 4, 5, 6];
export const WEEKDAY_WORKDAYS: readonly ReminderWeekday[] = [1, 2, 3, 4, 5];

export const WEEKDAY_LABELS: ReadonlyArray<{
  day: ReminderWeekday;
  short: string;
  letter: string;
}> = [
  { day: 0, short: "Sun", letter: "S" },
  { day: 1, short: "Mon", letter: "M" },
  { day: 2, short: "Tue", letter: "T" },
  { day: 3, short: "Wed", letter: "W" },
  { day: 4, short: "Thu", letter: "T" },
  { day: 5, short: "Fri", letter: "F" },
  { day: 6, short: "Sat", letter: "S" },
];

export const DEFAULT_NOTIFICATION_REMINDERS: NotificationReminderSettings = {
  moodCheckInEnabled: true,
  moodCheckInTime: "09:00",
  moodCheckInDays: [0, 1, 2, 3, 4, 5, 6],
  journalReflectionEnabled: true,
  journalReflectionTime: "20:00",
  journalReflectionDays: [0, 1, 2, 3, 4, 5, 6],
  onlyRemindIfPending: true,
  deliveryChannel: "in-app",
  quietHoursEnabled: false,
  quietHoursStart: "22:00",
  quietHoursEnd: "07:00",
};

const TIME_24H_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function normalizeReminderTime(value: unknown, fallback: string): string {
  if (typeof value !== "string") return fallback;
  const trimmed = value.trim();
  if (TIME_24H_REGEX.test(trimmed)) {
    return trimmed;
  }
  return fallback;
}

export function normalizeReminderDays(
  value: unknown,
  fallback: readonly ReminderWeekday[] = ALL_WEEKDAYS
): ReminderWeekday[] {
  if (!Array.isArray(value)) {
    return [...fallback];
  }
  const unique = new Set<ReminderWeekday>();
  for (const item of value) {
    if (
      typeof item === "number" &&
      Number.isInteger(item) &&
      item >= 0 &&
      item <= 6
    ) {
      unique.add(item as ReminderWeekday);
    }
  }
  return Array.from(unique).sort((a, b) => a - b);
}

export function normalizeReminderChannel(value: unknown): ReminderChannel {
  if (value === "in-app" || value === "browser" || value === "both") {
    return value;
  }
  return DEFAULT_NOTIFICATION_REMINDERS.deliveryChannel;
}

export function normalizeNotificationReminders(
  raw?: Partial<NotificationReminderSettings> | null
): NotificationReminderSettings {
  if (!raw || typeof raw !== "object") {
    return {
      ...DEFAULT_NOTIFICATION_REMINDERS,
      moodCheckInDays: [...DEFAULT_NOTIFICATION_REMINDERS.moodCheckInDays],
      journalReflectionDays: [
        ...DEFAULT_NOTIFICATION_REMINDERS.journalReflectionDays,
      ],
    };
  }

  return {
    moodCheckInEnabled:
      typeof raw.moodCheckInEnabled === "boolean"
        ? raw.moodCheckInEnabled
        : DEFAULT_NOTIFICATION_REMINDERS.moodCheckInEnabled,
    moodCheckInTime: normalizeReminderTime(
      raw.moodCheckInTime,
      DEFAULT_NOTIFICATION_REMINDERS.moodCheckInTime
    ),
    moodCheckInDays: normalizeReminderDays(
      raw.moodCheckInDays,
      DEFAULT_NOTIFICATION_REMINDERS.moodCheckInDays
    ),
    journalReflectionEnabled:
      typeof raw.journalReflectionEnabled === "boolean"
        ? raw.journalReflectionEnabled
        : DEFAULT_NOTIFICATION_REMINDERS.journalReflectionEnabled,
    journalReflectionTime: normalizeReminderTime(
      raw.journalReflectionTime,
      DEFAULT_NOTIFICATION_REMINDERS.journalReflectionTime
    ),
    journalReflectionDays: normalizeReminderDays(
      raw.journalReflectionDays,
      DEFAULT_NOTIFICATION_REMINDERS.journalReflectionDays
    ),
    onlyRemindIfPending:
      typeof raw.onlyRemindIfPending === "boolean"
        ? raw.onlyRemindIfPending
        : DEFAULT_NOTIFICATION_REMINDERS.onlyRemindIfPending,
    deliveryChannel: normalizeReminderChannel(raw.deliveryChannel),
    quietHoursEnabled:
      typeof raw.quietHoursEnabled === "boolean"
        ? raw.quietHoursEnabled
        : DEFAULT_NOTIFICATION_REMINDERS.quietHoursEnabled,
    quietHoursStart: normalizeReminderTime(
      raw.quietHoursStart,
      DEFAULT_NOTIFICATION_REMINDERS.quietHoursStart
    ),
    quietHoursEnd: normalizeReminderTime(
      raw.quietHoursEnd,
      DEFAULT_NOTIFICATION_REMINDERS.quietHoursEnd
    ),
  };
}

export function parseTimeToMinutes(timeStr: string): number {
  const match = TIME_24H_REGEX.exec(timeStr);
  if (!match) return 0;
  return Number(match[1]) * 60 + Number(match[2]);
}

export function formatReminderTime12h(timeStr: string): string {
  const safe = normalizeReminderTime(timeStr, "09:00");
  const [hourStr, minStr] = safe.split(":");
  const hour24 = Number(hourStr);
  const period = hour24 >= 12 ? "PM" : "AM";
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${hour12}:${minStr} ${period}`;
}

export function isWithinQuietHours(
  currentMinutes: number,
  startStr: string,
  endStr: string
): boolean {
  const start = parseTimeToMinutes(normalizeReminderTime(startStr, "22:00"));
  const end = parseTimeToMinutes(normalizeReminderTime(endStr, "07:00"));
  if (start === end) return false;
  if (start < end) {
    return currentMinutes >= start && currentMinutes < end;
  }
  // Overnight quiet hours (e.g. 22:00 to 07:00)
  return currentMinutes >= start || currentMinutes < end;
}

export interface DueReminderAlert {
  kind: "mood" | "journal";
  key: string;
  dateKey: string;
  scheduledTime: string;
  title: string;
  body: string;
}

export interface EvaluateRemindersInput {
  reminders: NotificationReminderSettings;
  hasCheckedInToday: boolean;
  hasJournaledToday: boolean;
  dismissedKeys?: string[];
  referenceDate?: Date;
}

/**
 * Evaluates which daily reminders (mood check-in or journal reflection) are currently due
 * based on weekday selection, scheduled time, quiet hours, completion state, and dismissals.
 */
export function evaluateDueReminders(
  input: EvaluateRemindersInput
): DueReminderAlert[] {
  const reminders = normalizeNotificationReminders(input.reminders);
  const now = input.referenceDate ?? new Date();
  const todayKey = toLocalDateKey(now);
  const weekday = now.getDay() as ReminderWeekday;
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const dismissed = new Set(input.dismissedKeys ?? []);

  if (
    reminders.quietHoursEnabled &&
    isWithinQuietHours(
      nowMinutes,
      reminders.quietHoursStart,
      reminders.quietHoursEnd
    )
  ) {
    return [];
  }

  const due: DueReminderAlert[] = [];

  if (
    reminders.moodCheckInEnabled &&
    reminders.moodCheckInDays.includes(weekday) &&
    nowMinutes >= parseTimeToMinutes(reminders.moodCheckInTime) &&
    (!reminders.onlyRemindIfPending || !input.hasCheckedInToday)
  ) {
    const key = `mood:${todayKey}`;
    if (!dismissed.has(key)) {
      due.push({
        kind: "mood",
        key,
        dateKey: todayKey,
        scheduledTime: reminders.moodCheckInTime,
        title: "Daily Mood Check-In",
        body: `Scheduled for ${formatReminderTime12h(reminders.moodCheckInTime)} · Capture how you're arriving today.`,
      });
    }
  }

  if (
    reminders.journalReflectionEnabled &&
    reminders.journalReflectionDays.includes(weekday) &&
    nowMinutes >= parseTimeToMinutes(reminders.journalReflectionTime) &&
    (!reminders.onlyRemindIfPending || !input.hasJournaledToday)
  ) {
    const key = `journal:${todayKey}`;
    if (!dismissed.has(key)) {
      due.push({
        kind: "journal",
        key,
        dateKey: todayKey,
        scheduledTime: reminders.journalReflectionTime,
        title: "Daily Reflection Habit",
        body: `Scheduled for ${formatReminderTime12h(reminders.journalReflectionTime)} · Write a reflection to keep your streak alive.`,
      });
    }
  }

  return due;
}

/**
 * Formats the next scheduled reminder day & time relative to referenceDate.
 */
export function computeNextReminderLabel(
  enabled: boolean,
  timeStr: string,
  days: readonly ReminderWeekday[],
  referenceDate: Date = new Date()
): string {
  if (!enabled) return "Paused";
  const normalizedDays = normalizeReminderDays(days, []);
  if (normalizedDays.length === 0) return "No days selected";

  const formattedTime = formatReminderTime12h(timeStr);
  const scheduledMins = parseTimeToMinutes(normalizeReminderTime(timeStr, "09:00"));
  const nowMins = referenceDate.getHours() * 60 + referenceDate.getMinutes();

  for (let offset = 0; offset < 7; offset++) {
    const candidateDay = ((referenceDate.getDay() + offset) % 7) as ReminderWeekday;
    if (!normalizedDays.includes(candidateDay)) continue;
    if (offset === 0 && nowMins > scheduledMins) continue;

    if (offset === 0) return `Today at ${formattedTime}`;
    if (offset === 1) return `Tomorrow at ${formattedTime}`;
    const shortName =
      WEEKDAY_LABELS.find((w) => w.day === candidateDay)?.short ?? "";
    return `${shortName} at ${formattedTime}`;
  }

  // Fallback if only today is selected and time has already passed today
  const fallbackShort =
    WEEKDAY_LABELS.find((w) => w.day === normalizedDays[0])?.short ?? "";
  return `Next ${fallbackShort} at ${formattedTime}`;
}

export function readDismissedReminderKeys(): string[] {
  if (typeof window === "undefined" || !window.localStorage) {
    return [];
  }
  try {
    const raw = window.localStorage.getItem(DISMISSED_REMINDERS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((k): k is string => typeof k === "string");
  } catch {
    return [];
  }
}

export function markReminderDismissed(key: string): string[] {
  const existing = readDismissedReminderKeys();
  const next = Array.from(new Set([...existing, key])).slice(-30);
  if (typeof window !== "undefined" && window.localStorage) {
    try {
      window.localStorage.setItem(
        DISMISSED_REMINDERS_STORAGE_KEY,
        JSON.stringify(next)
      );
    } catch {
      // Ignore storage quota errors
    }
  }
  return next;
}
