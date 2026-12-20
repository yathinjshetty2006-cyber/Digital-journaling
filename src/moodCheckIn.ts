import { toLocalDateKey } from "./entrySearch";
import type { CoreMoodEmotion, DailyMoodCheckIn } from "./types";

export const MOOD_CHECKIN_STORAGE_KEY = "daily_mood_checkins";
export const MAX_MOOD_CHECKIN_NOTE_LENGTH = 160;
export const MIN_MOOD_CHECKIN_INTENSITY = 1;
export const MAX_MOOD_CHECKIN_INTENSITY = 5;
export const MAX_LOCAL_MOOD_CHECKINS = 90;

export interface CoreMoodOption {
  id: CoreMoodEmotion;
  label: string;
  sentiment: "positive" | "neutral" | "negative";
  defaultIntensity: number;
  hint: string;
  draftTag: string;
}

export const CORE_MOOD_OPTIONS: readonly CoreMoodOption[] = [
  {
    id: "calm",
    label: "Calm",
    sentiment: "positive",
    defaultIntensity: 3,
    hint: "Grounded & steady",
    draftTag: "#calm",
  },
  {
    id: "energized",
    label: "Energized",
    sentiment: "positive",
    defaultIntensity: 4,
    hint: "Focused & uplifted",
    draftTag: "#energized",
  },
  {
    id: "hopeful",
    label: "Hopeful",
    sentiment: "positive",
    defaultIntensity: 4,
    hint: "Warm & open",
    draftTag: "#hopeful",
  },
  {
    id: "reflective",
    label: "Reflective",
    sentiment: "neutral",
    defaultIntensity: 3,
    hint: "Quiet & observant",
    draftTag: "#reflective",
  },
  {
    id: "tired",
    label: "Tired",
    sentiment: "neutral",
    defaultIntensity: 2,
    hint: "Low energy today",
    draftTag: "#tired",
  },
  {
    id: "stressed",
    label: "Stressed",
    sentiment: "negative",
    defaultIntensity: 4,
    hint: "Tense or overloaded",
    draftTag: "#stressed",
  },
] as const;

const ALLOWED_EMOTIONS = new Set<CoreMoodEmotion>(
  CORE_MOOD_OPTIONS.map((o) => o.id)
);

const WEEKDAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

export function getCoreMoodOption(emotion: CoreMoodEmotion): CoreMoodOption {
  return (
    CORE_MOOD_OPTIONS.find((item) => item.id === emotion) ??
    CORE_MOOD_OPTIONS[0]
  );
}

export function normalizeMoodCheckInEmotion(value: unknown): CoreMoodEmotion {
  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase() as CoreMoodEmotion;
    if (ALLOWED_EMOTIONS.has(normalized)) {
      return normalized;
    }
  }
  return "reflective";
}

export function normalizeMoodCheckInIntensity(
  value: unknown,
  fallback = 3
): number {
  const num =
    typeof value === "number"
      ? value
      : typeof value === "string" && value.trim() !== ""
        ? Number(value)
        : NaN;

  if (!Number.isFinite(num)) {
    return fallback;
  }

  return Math.min(
    MAX_MOOD_CHECKIN_INTENSITY,
    Math.max(MIN_MOOD_CHECKIN_INTENSITY, Math.round(num))
  );
}

export function normalizeMoodCheckInNote(value: unknown): string {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, MAX_MOOD_CHECKIN_NOTE_LENGTH);
}

export function isValidDateKey(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

export function sanitizeMoodCheckIn(
  raw: unknown
): DailyMoodCheckIn | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  const dateKey = isValidDateKey(obj.dateKey)
    ? obj.dateKey
    : isValidDateKey(obj.id)
      ? obj.id
      : "";
  if (!dateKey) return null;

  const emotion = normalizeMoodCheckInEmotion(obj.emotion);
  const option = getCoreMoodOption(emotion);
  const intensity = normalizeMoodCheckInIntensity(
    obj.intensity,
    option.defaultIntensity
  );
  const note = normalizeMoodCheckInNote(obj.note);
  const recordedAt =
    typeof obj.recordedAt === "string" && obj.recordedAt.trim().length > 0
      ? obj.recordedAt.trim().slice(0, 64)
      : new Date(`${dateKey}T12:00:00.000Z`).toISOString();

  const checkIn: DailyMoodCheckIn = {
    id: dateKey,
    dateKey,
    emotion,
    sentiment: option.sentiment,
    intensity,
    recordedAt,
  };
  if (note.length > 0) {
    checkIn.note = note;
  }
  return checkIn;
}

export function createDailyMoodCheckIn(
  emotion: CoreMoodEmotion,
  options: {
    intensity?: number;
    note?: string;
    referenceDate?: Date;
  } = {}
): DailyMoodCheckIn {
  const safeEmotion = normalizeMoodCheckInEmotion(emotion);
  const option = getCoreMoodOption(safeEmotion);
  const refDate = options.referenceDate ?? new Date();
  const dateKey = toLocalDateKey(refDate);
  const intensity = normalizeMoodCheckInIntensity(
    options.intensity,
    option.defaultIntensity
  );
  const note = normalizeMoodCheckInNote(options.note);

  const record: DailyMoodCheckIn = {
    id: dateKey,
    dateKey,
    emotion: safeEmotion,
    sentiment: option.sentiment,
    intensity,
    recordedAt: refDate.toISOString(),
  };
  if (note.length > 0) {
    record.note = note;
  }
  return record;
}

export function upsertDailyMoodCheckIn(
  list: DailyMoodCheckIn[],
  next: DailyMoodCheckIn
): DailyMoodCheckIn[] {
  const map = new Map<string, DailyMoodCheckIn>();
  for (const item of list) {
    const clean = sanitizeMoodCheckIn(item);
    if (clean) {
      map.set(clean.dateKey, clean);
    }
  }
  const cleanNext = sanitizeMoodCheckIn(next);
  if (cleanNext) {
    map.set(cleanNext.dateKey, cleanNext);
  }
  return Array.from(map.values())
    .sort((a, b) => b.dateKey.localeCompare(a.dateKey))
    .slice(0, MAX_LOCAL_MOOD_CHECKINS);
}

export function mergeMoodCheckIns(
  localItems: DailyMoodCheckIn[],
  cloudItems: DailyMoodCheckIn[]
): DailyMoodCheckIn[] {
  const map = new Map<string, DailyMoodCheckIn>();
  for (const item of [...localItems, ...cloudItems]) {
    const clean = sanitizeMoodCheckIn(item);
    if (!clean) continue;
    const existing = map.get(clean.dateKey);
    if (!existing) {
      map.set(clean.dateKey, clean);
    } else {
      const existingTime = new Date(existing.recordedAt).getTime();
      const candidateTime = new Date(clean.recordedAt).getTime();
      if (
        Number.isNaN(existingTime) ||
        (!Number.isNaN(candidateTime) && candidateTime >= existingTime)
      ) {
        map.set(clean.dateKey, clean);
      }
    }
  }
  return Array.from(map.values())
    .sort((a, b) => b.dateKey.localeCompare(a.dateKey))
    .slice(0, MAX_LOCAL_MOOD_CHECKINS);
}

export function getTodayMoodCheckIn(
  list: DailyMoodCheckIn[],
  referenceDate: Date = new Date()
): DailyMoodCheckIn | null {
  const todayKey = toLocalDateKey(referenceDate);
  for (const item of list) {
    if (item.dateKey === todayKey) {
      return item;
    }
  }
  return null;
}

export interface MoodCheckInTrailDay {
  dateKey: string;
  dayShort: string;
  isToday: boolean;
  checkIn: DailyMoodCheckIn | null;
}

export function buildRecentMoodCheckInTrail(
  list: DailyMoodCheckIn[],
  days = 7,
  referenceDate: Date = new Date()
): MoodCheckInTrailDay[] {
  const byDate = new Map<string, DailyMoodCheckIn>();
  for (const item of list) {
    byDate.set(item.dateKey, item);
  }

  const today = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate(),
    12,
    0,
    0
  );
  const todayKey = toLocalDateKey(today);

  const trail: MoodCheckInTrailDay[] = [];
  for (let offset = days - 1; offset >= 0; offset--) {
    const d = new Date(today);
    d.setDate(today.getDate() - offset);
    const key = toLocalDateKey(d);
    trail.push({
      dateKey: key,
      dayShort: WEEKDAY_SHORT[d.getDay()],
      isToday: key === todayKey,
      checkIn: byDate.get(key) ?? null,
    });
  }
  return trail;
}

export function readLocalMoodCheckIns(): DailyMoodCheckIn[] {
  if (typeof window === "undefined" || !window.localStorage) {
    return [];
  }
  try {
    const raw = window.localStorage.getItem(MOOD_CHECKIN_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map(sanitizeMoodCheckIn)
      .filter((item): item is DailyMoodCheckIn => item !== null)
      .sort((a, b) => b.dateKey.localeCompare(a.dateKey))
      .slice(0, MAX_LOCAL_MOOD_CHECKINS);
  } catch {
    return [];
  }
}

export function writeLocalMoodCheckIns(items: DailyMoodCheckIn[]): void {
  if (typeof window === "undefined" || !window.localStorage) {
    return;
  }
  try {
    window.localStorage.setItem(
      MOOD_CHECKIN_STORAGE_KEY,
      JSON.stringify(items.slice(0, MAX_LOCAL_MOOD_CHECKINS))
    );
  } catch {
    // Ignore storage quota errors
  }
}
