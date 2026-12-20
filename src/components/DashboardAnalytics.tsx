import { useState, useMemo } from "react";
import { JournalEntry, ReadingSpeed } from "../types";
import { DEFAULT_DAILY_READING_GOAL_MINUTES } from "../utils";
import { 
  AreaChart, 
  Area, 
  ResponsiveContainer, 
  BarChart, 
  Bar, 
  LineChart,
  Line,
  ReferenceLine,
  CartesianGrid,
  XAxis, 
  YAxis, 
  Tooltip, 
  RadarChart, 
  PolarGrid, 
  PolarAngleAxis, 
  PolarRadiusAxis, 
  Radar, 
  PieChart, 
  Pie, 
  Cell 
} from "recharts";
import { 
  TrendingUp, 
  Sparkles, 
  Brain, 
  Activity, 
  Calendar, 
  Heart, 
  Zap, 
  Award,
  Maximize2,
  Minimize2,
  Workflow,
  Compass,
  ArrowRight,
  Printer,
  Moon,
  Users,
  MapPin,
  Eye,
  ChevronLeft,
  ChevronRight,
  Flame,
  Star,
  Clock,
  Check,
  CheckCircle2,
  Info,
  X,
  Download,
  FileJson,
  SlidersHorizontal,
  Tag
} from "lucide-react";
import {
  ALL_JOURNAL_CATEGORIES,
  CsvExportOptions,
  downloadAllJournalCsv,
  downloadDashboardCsv,
  downloadJournalJson,
  filterEntriesForCsvExport,
  formatExportRangeSummary,
} from "../csvExport";
import DashboardExportSettings from "./DashboardExportSettings";
import D3MoodPulseChart from "./D3MoodPulseChart";
import BentoWellnessGoalsCard from "./BentoWellnessGoalsCard";
import { buildDailySentimentTrends } from "../sentimentTrends";

interface DashboardAnalyticsProps {
  entries: JournalEntry[];
  onGenerateWeeklyReview: () => Promise<void>;
  isGeneratingWeekly: boolean;
  weeklyReviewText: string;
  dailyWellnessGoal?: number;
  dailyWellnessGoalFocus?: string;
  dailyReadingGoalMinutes?: number;
  readingSpeed?: ReadingSpeed;
  onUpdateDailyWellnessGoal?: (target: number, focus: string) => void;
}

export default function DashboardAnalytics({ 
  entries, 
  onGenerateWeeklyReview, 
  isGeneratingWeekly, 
  weeklyReviewText,
  dailyWellnessGoal = 1,
  dailyWellnessGoalFocus = "",
  dailyReadingGoalMinutes = DEFAULT_DAILY_READING_GOAL_MINUTES,
  readingSpeed = "average",
  onUpdateDailyWellnessGoal,
}: DashboardAnalyticsProps) {
  const [fullscreenChart, setFullscreenChart] = useState<string | null>(null);
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [exportOptions, setExportOptions] = useState<CsvExportOptions>({
    scope: "complete",
    selectedCategories: ALL_JOURNAL_CATEGORIES,
    dateRangePreset: "all",
  });
  const [lastExportFeedback, setLastExportFeedback] = useState<string | null>(null);

  // Calendar State for Dream & Lucidity Visualization
  const [calendarDate, setCalendarDate] = useState(() => new Date());
  const [selectedDateStr, setSelectedDateStr] = useState<string | null>(null);

  // Mood Trends 30-Day Emotional State Settings
  const [moodTrendsTimeframe, setMoodTrendsTimeframe] = useState<"30d" | "7d" | "all">("30d");
  // Metric Toggle: 'score' (1..10 Emotional State) vs 'polarity' (-1..+1 Polarity)
  const [sentimentMetricView, setSentimentMetricView] = useState<"score" | "polarity">("score");

  const filteredExportCount = useMemo(
    () => filterEntriesForCsvExport(entries, exportOptions).length,
    [entries, exportOptions]
  );

  const handleApplyExportOptions = (configuredOptions: CsvExportOptions) => {
    setExportOptions(configuredOptions);
    setLastExportFeedback("Export filters updated");
    setTimeout(() => setLastExportFeedback(null), 2500);
  };

  const handleConfirmCsvDownload = (configuredOptions: CsvExportOptions) => {
    setExportOptions(configuredOptions);
    const { exportedCount } = downloadDashboardCsv(entries, configuredOptions);
    setIsExportModalOpen(false);
    setLastExportFeedback(`CSV downloaded (${exportedCount} entries)`);
    setTimeout(() => setLastExportFeedback(null), 3000);
  };

  const handleConfirmJsonDownload = (configuredOptions?: CsvExportOptions) => {
    const opts = configuredOptions || exportOptions;
    setExportOptions(opts);
    const { exportedCount } = downloadJournalJson(entries, opts);
    setIsExportModalOpen(false);
    setLastExportFeedback(`JSON archive downloaded (${exportedCount} entries)`);
    setTimeout(() => setLastExportFeedback(null), 3000);
  };

  // Fallback data if entries are empty, which allows users to instantly preview what the graphs will look like under consistent journaling!
  const hasRealData = entries.length > 0;

  // Calendar Logic & Calculations
  const calendarYear = calendarDate.getFullYear();
  const calendarMonth = calendarDate.getMonth(); // 0-indexed

  const formatDateKey = (d: Date) => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };

  // Map user entries by YYYY-MM-DD
  const dreamEntriesByDate = useMemo(() => {
    const map: Record<string, JournalEntry[]> = {};
    entries.forEach(entry => {
      if (entry.category === 'Dream' && entry.timestamp) {
        const d = new Date(entry.timestamp);
        if (!isNaN(d.getTime())) {
          const key = formatDateKey(d);
          if (!map[key]) map[key] = [];
          map[key].push(entry);
        }
      }
    });
    return map;
  }, [entries]);

  // Check if active month has real user dream entries
  const activeMonthHasRealData = useMemo(() => {
    return Object.keys(dreamEntriesByDate).some(dateKey => {
      const [y, m] = dateKey.split('-').map(Number);
      return y === calendarYear && m === (calendarMonth + 1);
    });
  }, [dreamEntriesByDate, calendarYear, calendarMonth]);

  // Demo dream schedule for preview when no user dream logs exist in current month
  const demoDreamDates = useMemo(() => {
    const map: Record<string, { title: string; isLucid: boolean; quality: string; category: string; emotions: string[]; timeWoke: string }[]> = {};
    const totalDays = new Date(calendarYear, calendarMonth + 1, 0).getDate();
    // Sample days: 2, 4, 5, 8, 11, 14, 15, 18, 21, 22, 25, 28
    const sampleDays = [2, 4, 5, 8, 11, 14, 15, 18, 21, 22, 25, 28].filter(d => d <= totalDays);
    const lucidDays = [5, 14, 22]; // Days with lucid dreams

    sampleDays.forEach(d => {
      const key = `${calendarYear}-${String(calendarMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const isLucid = lucidDays.includes(d);
      map[key] = [{
        title: isLucid ? "Flying Over Crystal City & Shifting Reality (Lucid)" : "Ancient Library with Whispering Scrolls",
        isLucid,
        quality: isLucid ? "excellent" : "good",
        category: isLucid ? "lucid" : "adventure",
        emotions: isLucid ? ["Awe", "Clarity", "Euphoria"] : ["Curiosity", "Wonder"],
        timeWoke: "07:15 AM"
      }];
    });

    return map;
  }, [calendarYear, calendarMonth]);

  // Compute Calendar Grid Days
  const calendarDays = useMemo(() => {
    const firstDayOfMonth = new Date(calendarYear, calendarMonth, 1);
    const startingDayOfWeek = firstDayOfMonth.getDay(); // 0 = Sun
    const totalDaysInMonth = new Date(calendarYear, calendarMonth + 1, 0).getDate();
    const totalDaysInPrevMonth = new Date(calendarYear, calendarMonth, 0).getDate();

    const days: {
      date: Date;
      dateKey: string;
      dayNum: number;
      isCurrentMonth: boolean;
      isToday: boolean;
      entries: JournalEntry[];
      demoEntries?: { title: string; isLucid: boolean; quality: string; category: string; emotions: string[]; timeWoke: string }[];
      hasDream: boolean;
      hasLucid: boolean;
    }[] = [];

    const todayStr = formatDateKey(new Date());

    // Previous month padding
    for (let i = startingDayOfWeek - 1; i >= 0; i--) {
      const prevDate = new Date(calendarYear, calendarMonth - 1, totalDaysInPrevMonth - i);
      const key = formatDateKey(prevDate);
      const realEnts = dreamEntriesByDate[key] || [];
      days.push({
        date: prevDate,
        dateKey: key,
        dayNum: totalDaysInPrevMonth - i,
        isCurrentMonth: false,
        isToday: key === todayStr,
        entries: realEnts,
        hasDream: realEnts.length > 0,
        hasLucid: realEnts.some(e => e.dreamDetails?.dreamCategory === 'lucid' || e.dreamDetails?.lucidityLevel === 'fully' || e.dreamDetails?.lucidityLevel === 'partially')
      });
    }

    // Current month days
    for (let d = 1; d <= totalDaysInMonth; d++) {
      const currDate = new Date(calendarYear, calendarMonth, d);
      const key = formatDateKey(currDate);
      const realEnts = dreamEntriesByDate[key] || [];
      const demoEnts = !activeMonthHasRealData ? (demoDreamDates[key] || []) : [];

      const hasRealDream = realEnts.length > 0;
      const hasDemoDream = demoEnts.length > 0;

      const hasRealLucid = realEnts.some(e => 
        e.dreamDetails?.dreamCategory === 'lucid' || 
        e.dreamDetails?.lucidityLevel === 'fully' || 
        e.dreamDetails?.lucidityLevel === 'partially'
      );
      const hasDemoLucid = demoEnts.some(de => de.isLucid);

      days.push({
        date: currDate,
        dateKey: key,
        dayNum: d,
        isCurrentMonth: true,
        isToday: key === todayStr,
        entries: realEnts,
        demoEntries: demoEnts,
        hasDream: hasRealDream || hasDemoDream,
        hasLucid: hasRealLucid || hasDemoLucid
      });
    }

    // Next month padding
    const remaining = (7 - (days.length % 7)) % 7;
    for (let i = 1; i <= remaining; i++) {
      const nextDate = new Date(calendarYear, calendarMonth + 1, i);
      const key = formatDateKey(nextDate);
      const realEnts = dreamEntriesByDate[key] || [];
      days.push({
        date: nextDate,
        dateKey: key,
        dayNum: i,
        isCurrentMonth: false,
        isToday: key === todayStr,
        entries: realEnts,
        hasDream: realEnts.length > 0,
        hasLucid: realEnts.some(e => e.dreamDetails?.dreamCategory === 'lucid' || e.dreamDetails?.lucidityLevel === 'fully' || e.dreamDetails?.lucidityLevel === 'partially')
      });
    }

    return days;
  }, [calendarYear, calendarMonth, dreamEntriesByDate, activeMonthHasRealData, demoDreamDates]);

  // Statistics calculation for the current month
  const monthStats = useMemo(() => {
    const currentMonthDays = calendarDays.filter(d => d.isCurrentMonth);
    const totalDays = currentMonthDays.length;
    const dreamDaysCount = currentMonthDays.filter(d => d.hasDream).length;
    const lucidDaysCount = currentMonthDays.filter(d => d.hasLucid).length;
    const consistencyRate = Math.round((dreamDaysCount / (totalDays || 1)) * 100);
    const lucidityRatio = dreamDaysCount > 0 ? Math.round((lucidDaysCount / dreamDaysCount) * 100) : 0;

    // Streak calculation leading up to today
    let streak = 0;
    const today = new Date();
    let checkDate = new Date(today);
    const checkKeyToday = formatDateKey(checkDate);
    const todayHasDream = (dreamEntriesByDate[checkKeyToday] && dreamEntriesByDate[checkKeyToday].length > 0) || (!activeMonthHasRealData && demoDreamDates[checkKeyToday]?.length > 0);

    if (!todayHasDream) {
      checkDate.setDate(checkDate.getDate() - 1);
    }

    while (true) {
      const k = formatDateKey(checkDate);
      const hasD = (dreamEntriesByDate[k] && dreamEntriesByDate[k].length > 0) || (!activeMonthHasRealData && demoDreamDates[k]?.length > 0);
      if (hasD) {
        streak++;
        checkDate.setDate(checkDate.getDate() - 1);
      } else {
        break;
      }
    }

    return {
      totalDays,
      dreamDaysCount,
      lucidDaysCount,
      consistencyRate,
      lucidityRatio,
      streak
    };
  }, [calendarDays, dreamEntriesByDate, activeMonthHasRealData, demoDreamDates]);

  // Month navigation handlers
  const handlePrevMonth = () => {
    setCalendarDate(prev => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
    setSelectedDateStr(null);
  };

  const handleNextMonth = () => {
    setCalendarDate(prev => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
    setSelectedDateStr(null);
  };

  const handleTodayMonth = () => {
    setCalendarDate(new Date());
    setSelectedDateStr(formatDateKey(new Date()));
  };

  // Selected Day Data
  const selectedDayInfo = useMemo(() => {
    if (!selectedDateStr) return null;
    return calendarDays.find(d => d.dateKey === selectedDateStr) || null;
  }, [selectedDateStr, calendarDays]);

  // 1. Sentiment & Mood Trends: 30-Day Daily Average Sentiment Score Line Chart
  const { points: moodTrendsData, summary: moodTrendsSummary } = useMemo(
    () => buildDailySentimentTrends(entries, moodTrendsTimeframe),
    [entries, moodTrendsTimeframe]
  );

  // 2. Life Alignment Radar Scores (Calling index data)
  const alignmentRadarData = useMemo(() => {
    const defaultData = [
      { name: "Purpose Alignment", value: 6 },
      { name: "Mental Clarity", value: 5 },
      { name: "Emotional Stability", value: 7 },
      { name: "Core Discipline", value: 6 },
      { name: "Path Direction", value: 5 }
    ];

    if (!hasRealData) return defaultData;

    const callingEntries = entries.filter(e => e.category === "Calling" && e.callingDetails);
    if (callingEntries.length === 0) return defaultData;

    // Average values
    let align = 0, clarity = 0, emo = 0, disc = 0, dir = 0;
    callingEntries.forEach(e => {
      const cd = e.callingDetails!;
      align += cd.lifeAlignment || 5;
      clarity += cd.mentalClarity || 5;
      emo += cd.emotionalStability || 5;
      disc += cd.disciplineConsistency || 5;
      dir += cd.purposeDirection || 5;
    });

    const l = callingEntries.length;
    return [
      { name: "Purpose Alignment", value: Math.round((align / l) * 10) / 10 },
      { name: "Mental Clarity", value: Math.round((clarity / l) * 10) / 10 },
      { name: "Emotional Stability", value: Math.round((emo / l) * 10) / 10 },
      { name: "Core Discipline", value: Math.round((disc / l) * 10) / 10 },
      { name: "Path Direction", value: Math.round((dir / l) * 10) / 10 }
    ];
  }, [entries, hasRealData]);

  // 2b. Mood Distribution Radar Data: frequencies of different mood tags across all journal entries
  const { moodDistributionData, moodDistributionMeta } = useMemo(() => {
    const counts = new Map<string, number>();
    let totalTagsLogged = 0;

    for (const entry of entries) {
      if (!entry.moodTags || !Array.isArray(entry.moodTags)) continue;
      for (const raw of entry.moodTags) {
        const clean = raw.replace(/^#+/, "").trim();
        if (!clean) continue;
        const normalized = clean.charAt(0).toUpperCase() + clean.slice(1).toLowerCase();
        counts.set(normalized, (counts.get(normalized) || 0) + 1);
        totalTagsLogged++;
      }
    }

    const hasRealTags = counts.size > 0;

    if (!hasRealTags) {
      const demoRadar = [
        { mood: "Clarity", count: 8, fullMark: 12 },
        { mood: "Gratitude", count: 12, fullMark: 12 },
        { mood: "Calm", count: 9, fullMark: 12 },
        { mood: "Focused", count: 11, fullMark: 12 },
        { mood: "Lucid", count: 7, fullMark: 12 },
        { mood: "Reflective", count: 6, fullMark: 12 },
      ];
      return {
        moodDistributionData: demoRadar,
        moodDistributionMeta: {
          totalTags: 53,
          uniqueCount: 6,
          topMood: "Gratitude",
          topCount: 12,
          isDemo: true,
        },
      };
    }

    const sorted = Array.from(counts.entries())
      .map(([mood, count]) => ({ mood, count }))
      .sort((a, b) => b.count - a.count);

    // If user has fewer than 4 unique mood tags, pad with baseline reflective dimensions for clean geometry
    const baseline = ["Gratitude", "Clarity", "Calm", "Focused", "Reflective", "Lucid"];
    const merged = new Map<string, number>();
    for (const item of sorted) {
      merged.set(item.mood, item.count);
    }
    if (merged.size < 4) {
      for (const b of baseline) {
        if (!merged.has(b) && merged.size < 6) {
          merged.set(b, 0);
        }
      }
    }

    const topList = Array.from(merged.entries()).slice(0, 8);
    const maxVal = Math.max(...topList.map(([, c]) => c), 5);
    const fullMark = Math.ceil(maxVal * 1.2);

    const radarData = topList.map(([mood, count]) => ({
      mood,
      count,
      fullMark,
    }));

    return {
      moodDistributionData: radarData,
      moodDistributionMeta: {
        totalTags: totalTagsLogged,
        uniqueCount: counts.size,
        topMood: sorted[0]?.mood || "N/A",
        topCount: sorted[0]?.count || 0,
        isDemo: false,
      },
    };
  }, [entries]);

  // 3. Emotional Frequency Chart
  const emotionalFrequencyData = useMemo(() => {
    const rawFrequencies: Record<string, number> = {};

    if (!hasRealData) {
      return [
        { name: "Anxiety", value: 5, color: "#FDA4AF" },
        { name: "Curiosity", value: 8, color: "#34D399" },
        { name: "Stress", value: 4, color: "#FBBF24" },
        { name: "Peace", value: 6, color: "#60A5FA" },
        { name: "Confidence", value: 7, color: "#C084FC" }
      ];
    }

    // Capture from dream details, calling emotions, or mood tags
    entries.forEach(e => {
      if (e.category === "Dream" && e.dreamDetails?.keyEmotions) {
        e.dreamDetails.keyEmotions.forEach(emo => {
          rawFrequencies[emo] = (rawFrequencies[emo] || 0) + 1;
        });
      }
      if (e.category === "Calling" && e.callingDetails?.emotionalTracker) {
        e.callingDetails.emotionalTracker.forEach(row => {
          if (row.presentFrequency === "High") {
            rawFrequencies[row.emotion] = (rawFrequencies[row.emotion] || 0) + 3;
          } else if (row.presentFrequency === "Medium") {
            rawFrequencies[row.emotion] = (rawFrequencies[row.emotion] || 0) + 1.5;
          }
        });
      }
      if (e.moodTags) {
        e.moodTags.forEach(tag => {
          const formatted = tag.replace("#", "").trim();
          if (formatted.length > 2) {
            rawFrequencies[formatted] = (rawFrequencies[formatted] || 0) + 0.5;
          }
        });
      }
    });

    const parsed = Object.keys(rawFrequencies).map(key => {
      const capital = key.charAt(0).toUpperCase() + key.slice(1);
      return {
        name: capital,
        value: Math.round(rawFrequencies[key] * 10) / 10
      };
    }).sort((a,b) => b.value - a.value).slice(0, 5);

    const colors = ["#34D399", "#60A5FA", "#C084FC", "#FBBF24", "#FDA4AF"];
    return parsed.map((item, idx) => ({
      ...item,
      color: colors[idx % colors.length]
    }));
  }, [entries, hasRealData]);

  // 3b. Habit Streak & Consecutive Days Tracking
  const habitStreakStats = useMemo(() => {
    const toDateKey = (date: Date) => {
      const y = date.getFullYear();
      const m = String(date.getMonth() + 1).padStart(2, "0");
      const d = String(date.getDate()).padStart(2, "0");
      return `${y}-${m}-${d}`;
    };

    const activeDatesSet = new Set<string>();
    for (const entry of entries) {
      if (!entry.timestamp) continue;
      const d = new Date(entry.timestamp);
      if (Number.isNaN(d.getTime())) continue;
      activeDatesSet.add(toDateKey(d));
    }

    const today = new Date();
    const todayKey = toDateKey(today);

    const yesterday = new Date(today);
    yesterday.setDate(today.getDate() - 1);
    const yesterdayKey = toDateKey(yesterday);

    const loggedToday = activeDatesSet.has(todayKey);

    if (entries.length === 0) {
      return {
        currentStreak: 5,
        longestStreak: 12,
        totalActiveDays: 18,
        loggedToday: true,
        isStreakActive: true,
        streakStatus: "On Fire!",
        isDemo: true,
        weeklyDots: [
          { day: "Mon", date: "2026-05-18", logged: true, isToday: false },
          { day: "Tue", date: "2026-05-19", logged: true, isToday: false },
          { day: "Wed", date: "2026-05-20", logged: true, isToday: false },
          { day: "Thu", date: "2026-05-21", logged: false, isToday: false },
          { day: "Fri", date: "2026-05-22", logged: true, isToday: false },
          { day: "Sat", date: "2026-05-23", logged: true, isToday: false },
          { day: "Sun", date: "2026-05-24", logged: true, isToday: true },
        ],
      };
    }

    let currentStreak = 0;
    let isStreakActive = false;

    let checkDate = new Date(today);
    if (activeDatesSet.has(todayKey)) {
      isStreakActive = true;
    } else if (activeDatesSet.has(yesterdayKey)) {
      isStreakActive = true;
      checkDate = yesterday;
    } else {
      isStreakActive = false;
    }

    if (isStreakActive) {
      while (true) {
        const key = toDateKey(checkDate);
        if (activeDatesSet.has(key)) {
          currentStreak++;
          checkDate.setDate(checkDate.getDate() - 1);
        } else {
          break;
        }
      }
    }

    // Longest streak calculation
    const sortedDates = Array.from(activeDatesSet).sort();
    let longestStreak = 0;
    let tempStreak = 0;
    let prevEpochDay: number | null = null;

    for (const dateStr of sortedDates) {
      const [y, m, d] = dateStr.split("-").map(Number);
      const epochDay = Math.floor(
        new Date(y, m - 1, d, 12, 0, 0).getTime() / (1000 * 60 * 60 * 24)
      );
      if (prevEpochDay === null || epochDay === prevEpochDay + 1) {
        tempStreak++;
      } else if (epochDay > prevEpochDay + 1) {
        tempStreak = 1;
      }
      prevEpochDay = epochDay;
      if (tempStreak > longestStreak) {
        longestStreak = tempStreak;
      }
    }

    if (currentStreak > longestStreak) {
      longestStreak = currentStreak;
    }

    // Last 7 days visual streak indicators
    const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    const weeklyDots = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const key = toDateKey(d);
      weeklyDots.push({
        day: dayNames[d.getDay()],
        date: key,
        logged: activeDatesSet.has(key),
        isToday: key === todayKey,
      });
    }

    let streakStatus = "Start your streak!";
    if (currentStreak >= 30) streakStatus = "Legendary Streak!";
    else if (currentStreak >= 14) streakStatus = "Unstoppable Momentum!";
    else if (currentStreak >= 7) streakStatus = "One Week Habit Master!";
    else if (currentStreak >= 3) streakStatus = "Building Consistency!";
    else if (currentStreak > 0)
      streakStatus = loggedToday ? "Streak Kept Today!" : "Journal Today to Keep!";

    return {
      currentStreak,
      longestStreak,
      totalActiveDays: activeDatesSet.size,
      loggedToday,
      isStreakActive,
      streakStatus,
      isDemo: false,
      weeklyDots,
    };
  }, [entries]);

  // 4. Habit Consistency
  const habitConsistencyData = useMemo(() => {
    if (!hasRealData) {
      return [
        { day: "Mon", energy: 5, focus: 7, mood: 6, discipline: 8 },
        { day: "Tue", energy: 6, focus: 8, mood: 5, discipline: 9 },
        { day: "Wed", energy: 8, focus: 5, mood: 7, discipline: 6 },
        { day: "Thu", energy: 7, focus: 9, mood: 8, discipline: 7 },
        { day: "Fri", energy: 6, focus: 6, mood: 4, discipline: 5 },
        { day: "Sat", energy: 9, focus: 8, mood: 9, discipline: 9 },
        { day: "Sun", energy: 8, focus: 7, mood: 8, discipline: 8 }
      ];
    }

    const ratingsMap = { low: 3, medium: 6, high: 10 };
    const daysWeek = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
    const results = daysWeek.map(day => ({
      day: day.slice(0, 3),
      energy: 0,
      focus: 0,
      mood: 0,
      discipline: 0,
      count: 0
    }));

    entries.forEach(e => {
      if (e.category === "Habit" && e.habitDetails?.weeklyVisualization) {
        e.habitDetails.weeklyVisualization.forEach(row => {
          const targetDay = results.find(item => item.day.toLowerCase() === row.day.slice(0, 3).toLowerCase());
          if (targetDay) {
            targetDay.energy += ratingsMap[row.energy || "medium"];
            targetDay.focus += ratingsMap[row.focus || "medium"];
            targetDay.mood += ratingsMap[row.mood || "medium"];
            targetDay.discipline += ratingsMap[row.discipline || "medium"];
            targetDay.count += 1;
          }
        });
      }
    });

    return results.map(r => ({
      day: r.day,
      energy: r.count > 0 ? Math.round(r.energy / r.count) : 5,
      focus: r.count > 0 ? Math.round(r.focus / r.count) : 5,
      mood: r.count > 0 ? Math.round(r.mood / r.count) : 5,
      discipline: r.count > 0 ? Math.round(r.discipline / r.count) : 5
    }));
  }, [entries, hasRealData]);

  // 5. Purpose Evolution Timeline data (chronological log of keys)
  const timelineNodes = useMemo(() => {
    const nodes: { id: string; date: string; category: string; title: string; desc: string; target: string }[] = [];
    
    entries.forEach(e => {
      if (e.category === "Decision" && e.decisionDetails) {
        nodes.push({
          id: e.id,
          date: new Date(e.timestamp).toLocaleDateString("en-US", { month: "short", day: "numeric" }),
          category: "Decision",
          title: e.decisionDetails.decisionTitle || "Option Evaluation",
          desc: e.decisionDetails.finalReflection || e.summary,
          target: "Evaluation Completed"
        });
      } else if (e.category === "Calling" && e.callingDetails) {
        nodes.push({
          id: e.id,
          date: new Date(e.timestamp).toLocaleDateString("en-US", { month: "short", day: "numeric" }),
          category: "Calling",
          title: "Calling Self-Comparison",
          desc: e.callingDetails.purpose || e.summary,
          target: e.callingDetails.nextStep ? `Next step: ${e.callingDetails.nextStep}` : ""
        });
      } else if (e.category === "SWOT" && e.swotDetails) {
        nodes.push({
          id: e.id,
          date: new Date(e.timestamp).toLocaleDateString("en-US", { month: "short", day: "numeric" }),
          category: "SWOT Strategy",
          title: e.swotDetails.objective || "Situation Matrix",
          desc: e.swotDetails.reflection || e.summary,
          target: `Focus potential: ${e.swotDetails.opportunityPotential || 5}/10`
        });
      }
    });

    if (nodes.length === 0) {
      // Mock timeline
      return [
        { id: "m-1", date: "May 15", category: "Calling Alignment", title: "Core Purpose Definition", desc: "Realized design-first engineering and coaching build my primary flow.", target: "Micro-skill testing" },
        { id: "m-2", date: "May 20", category: "SWOT Strategy", title: "Applet Expansion Plan", desc: "Assessed weakness in server-side state latency, prioritizing modular client setups.", target: "Action items listed" },
        { id: "m-3", date: "May 24", category: "Decision Mapping", title: "Product Architecture Choice", desc: "Formulated heatmap rating options, concluding C over B for sustainable development.", target: "Ready to deploy" }
      ];
    }

    return nodes.sort((a,b) => b.date.localeCompare(a.date));
  }, [entries]);

  // 6. Relationship correlations between habits, emotions, dreams, and goals
  const relationsList = useMemo(() => {
    interface RelationItem {
      source: string;
      sourceVal: string;
      relType: string;
      target: string;
      targetVal: string;
      impact: "positive" | "negative" | "warning";
    }

    const relations: RelationItem[] = [];

    // Gather trigger loops
    entries.forEach(e => {
      if (e.category === "Habit" && e.habitDetails?.triggerAnalysis) {
        e.habitDetails.triggerAnalysis.forEach(row => {
          if (row.trigger && row.emotion) {
            relations.push({
              source: `Trigger Context: "${row.trigger}"`,
              sourceVal: `Emits emotion: ${row.emotion}`,
              relType: "leading to action",
              target: `Pattern Action: "${row.actionTaken}"`,
              targetVal: `Result: ${row.result}`,
              impact: row.result.toLowerCase().includes("bad") || row.result.toLowerCase().includes("delayed") ? "warning" : "positive"
            });
          }
        });
      }

      if (e.category === "Dream" && e.dreamDetails) {
        const dd = e.dreamDetails;
        if (dd.sleepQuality === "poor") {
          relations.push({
            source: "Poor Sleep Quality",
            sourceVal: `Sensory score: ${dd.intensity}/10`,
            relType: "often correlates with",
            target: `Dream State: ${dd.dreamCategory}`,
            targetVal: `Lucidity level: ${dd.lucidityLevel}`,
            impact: dd.dreamCategory === "nightmare" ? "negative" : "warning"
          });
        }
      }
    });

    if (relations.length === 0) {
      // Mock correlation
      return [
        { source: "Late Evening Screen Usage (Trigger)", sourceVal: "Induces Cognitive Fatigue", relType: "direct response leads to", target: "Dream recall depletion & nightmare frequency", targetVal: "Sleep quality fair", impact: "warning" as const },
        { source: "3-Bullet Morning Gratitude Log", sourceVal: "Calms Amygdala hyper-alertness", relType: "proactively aligns with", target: "Daily strategic SWOT objectivity success", targetVal: "Opportunity focus rises", impact: "positive" as const }
      ];
    }

    return relations;
  }, [entries]);

  // Dream Pattern Analysis: extracts recurring symbols, characters, and environments
  const dreamPatterns = useMemo(() => {
    const dreamEntries = entries.filter(e => e.category === "Dream" && e.dreamDetails);
    
    const symbolCounts: Record<string, number> = {};
    const peopleCounts: Record<string, number> = {};
    const placeCounts: Record<string, number> = {};

    dreamEntries.forEach(e => {
      const dd = e.dreamDetails!;
      
      // 1. Process Symbols
      if (dd.symbols) {
        dd.symbols.toLowerCase().split(/[,\n;]+/).map(t => t.trim()).filter(Boolean).forEach(t => {
          symbolCounts[t] = (symbolCounts[t] || 0) + 1;
        });
      }
      
      // 2. Process People & Animals
      if (dd.peopleOrAnimals) {
        dd.peopleOrAnimals.toLowerCase().split(/[,\n;]+/).map(t => t.trim()).filter(Boolean).forEach(t => {
          peopleCounts[t] = (peopleCounts[t] || 0) + 1;
        });
      }
      
      // 3. Process Places
      if (dd.places) {
        dd.places.toLowerCase().split(/[,\n;]+/).map(t => t.trim()).filter(Boolean).forEach(t => {
          placeCounts[t] = (placeCounts[t] || 0) + 1;
        });
      }
    });

    const getSortedList = (counts: Record<string, number>) => {
      return Object.entries(counts)
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count);
    };

    const hasDreamData = dreamEntries.length > 0;

    // Fallback/demo metrics to show capability on initial load
    const demoSymbols = [
      { name: "flowing water (sea/river)", count: 3 },
      { name: "storm/dark clouds", count: 2 },
      { name: "flying or floating", count: 2 },
      { name: "clocks with no hands", count: 1 }
    ];
    const demoPeople = [
      { name: "unknown shadows", count: 2 },
      { name: "childhood friend", count: 2 },
      { name: "talking black cat", count: 1 }
    ];
    const demoPlaces = [
      { name: "abandoned old attic", count: 3 },
      { name: "infinite white beach", count: 2 },
      { name: "winding school corridors", count: 1 }
    ];

    return {
      symbols: hasDreamData ? getSortedList(symbolCounts).slice(0, 10) : demoSymbols,
      people: hasDreamData ? getSortedList(peopleCounts).slice(0, 10) : demoPeople,
      places: hasDreamData ? getSortedList(placeCounts).slice(0, 10) : demoPlaces,
      hasRealDreamData: hasDreamData && (Object.keys(symbolCounts).length > 0 || Object.keys(peopleCounts).length > 0 || Object.keys(placeCounts).length > 0),
      totalDreamLogs: dreamEntries.length
    };
  }, [entries]);

  return (
    <div className="space-y-6">
      {/* Dashboard CSV Export Toolbar */}
      <div className="bg-white dark:bg-[#0E1017] p-4 rounded-2xl border border-gray-100 dark:border-neutral-800/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="text-left min-w-0">
          <h2 className="text-sm font-semibold text-neutral-800 dark:text-neutral-100 tracking-tight">
            Analytics &amp; Journal Data Export
          </h2>
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
            <span className="font-mono tabular-nums">
              {filteredExportCount} of {entries.length} entries
            </span>
            <span aria-hidden="true">·</span>
            <span>{formatExportRangeSummary(exportOptions)}</span>
            <span aria-hidden="true">·</span>
            <span className="truncate max-w-[260px]">
              {exportOptions.selectedCategories.length === ALL_JOURNAL_CATEGORIES.length
                ? `All ${ALL_JOURNAL_CATEGORIES.length} categories`
                : exportOptions.selectedCategories.length === 0
                  ? "No categories selected"
                  : exportOptions.selectedCategories.join(", ")}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {lastExportFeedback && (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400 pr-1 whitespace-nowrap">
              <Check className="w-3.5 h-3.5 shrink-0" />
              <span>{lastExportFeedback}</span>
            </span>
          )}

          <button
            type="button"
            onClick={() => setIsExportModalOpen(true)}
            className="h-10 px-3.5 rounded-xl border border-gray-200 dark:border-neutral-800 bg-gray-50 dark:bg-neutral-900 hover:bg-gray-100 dark:hover:bg-neutral-800 text-neutral-800 dark:text-neutral-200 text-xs font-medium inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
            <span>Dashboard Export Settings</span>
          </button>

          <button
            type="button"
            onClick={() => handleConfirmJsonDownload(exportOptions)}
            disabled={exportOptions.selectedCategories.length === 0}
            title="Download JSON file of journal entries for local archival"
            className="h-10 px-3.5 rounded-xl border border-gray-200 dark:border-neutral-800 bg-gray-50 dark:bg-neutral-900 hover:bg-gray-100 dark:hover:bg-neutral-800 text-neutral-800 dark:text-neutral-200 text-xs font-medium inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40"
          >
            <FileJson className="w-3.5 h-3.5 shrink-0 text-amber-500" />
            <span>Export JSON</span>
          </button>

          <button
            type="button"
            onClick={() => handleConfirmCsvDownload(exportOptions)}
            disabled={exportOptions.selectedCategories.length === 0}
            title="Download CSV filtered by selected date range and categories"
            className="h-10 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-45 disabled:cursor-not-allowed text-white text-xs font-medium inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40"
          >
            <Download className="w-3.5 h-3.5 shrink-0" />
            <span>Download CSV</span>
          </button>
        </div>
      </div>

      <DashboardExportSettings
        isOpen={isExportModalOpen}
        entries={entries}
        initialOptions={exportOptions}
        onClose={() => setIsExportModalOpen(false)}
        onApplyOptions={handleApplyExportOptions}
        onConfirmDownload={handleConfirmCsvDownload}
        onConfirmDownloadJson={handleConfirmJsonDownload}
      />

      {/* Top Banner stats */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
        {[
          {
            label: "Habit Streak",
            value: `${habitStreakStats.currentStreak} ${habitStreakStats.currentStreak === 1 ? "Day" : "Days"}`,
            desc: habitStreakStats.isDemo
              ? "Preview streak"
              : habitStreakStats.currentStreak > 0
                ? (habitStreakStats.loggedToday ? "Streak kept today!" : `Active · Best ${habitStreakStats.longestStreak}d`)
                : `0 active · Best ${habitStreakStats.longestStreak}d`,
            icon: Flame,
            color:
              habitStreakStats.currentStreak > 0
                ? "text-amber-500 bg-amber-50 dark:bg-amber-950/40 border border-amber-200/60 dark:border-amber-800/60"
                : "text-neutral-400 bg-gray-50 dark:bg-neutral-900",
            flameGlow: habitStreakStats.currentStreak > 0,
          },
          { label: "Total Logs", value: entries.length, desc: "Across modules", icon: Activity, color: "text-emerald-500 bg-gray-50 dark:bg-neutral-900", flameGlow: false },
          { label: "Dream Lucidity Rate", value: entries.filter(e => e.category === "Dream" && e.dreamDetails?.lucidityLevel === "fully").length, desc: "Active dreams", icon: Zap, color: "text-amber-500 bg-gray-50 dark:bg-neutral-900", flameGlow: false },
          { label: "Calling Alignment Index", value: entries.find(e => e.category === "Calling" && e.callingDetails)?.callingDetails?.lifeAlignment || "N/A", desc: "Out of 10", icon: Compass, color: "text-purple-500 bg-gray-50 dark:bg-neutral-900", flameGlow: false },
          { label: "Strategic Plans", value: entries.filter(e => e.category === "SWOT" && e.swotDetails).length, desc: "Action grids", icon: Award, color: "text-blue-500 bg-gray-50 dark:bg-neutral-900", flameGlow: false }
        ].map((stat, i) => (
          <div key={i} className={`bg-white dark:bg-[#0E1017] p-4 rounded-2xl border ${stat.flameGlow ? "border-amber-200/80 dark:border-amber-900/60 shadow-xs ring-1 ring-amber-500/10" : "border-gray-100 dark:border-neutral-800/60 shadow-xs"} flex items-center justify-between`}>
            <div>
              <span className="text-[10px] uppercase font-bold tracking-widest text-neutral-400 dark:text-neutral-500 block">
                {stat.label}
              </span>
              <div className="flex items-center gap-1.5 mt-0.5">
                {stat.icon === Flame && (
                  <Flame className={`w-4 h-4 ${stat.flameGlow ? "text-amber-500 fill-amber-500 animate-pulse" : "text-neutral-400"}`} />
                )}
                <span className="text-xl font-bold font-sans text-neutral-800 dark:text-neutral-100 block">
                  {stat.value}
                </span>
              </div>
              <span className="text-[9px] text-neutral-400 mt-0.5 block truncate max-w-[140px]">
                {stat.desc}
              </span>
            </div>
            <span className={`p-2.5 rounded-xl ${stat.color}`}>
              <stat.icon className={`w-4 h-4 ${stat.flameGlow ? "fill-current" : ""}`} />
            </span>
          </div>
        ))}
      </div>

      {/* Daily Wellness Goals Circular Progress Indicators */}
      <BentoWellnessGoalsCard
        entries={entries}
        dailyWellnessGoal={dailyWellnessGoal}
        dailyWellnessGoalFocus={dailyWellnessGoalFocus}
        dailyReadingGoalMinutes={dailyReadingGoalMinutes}
        readingSpeed={readingSpeed}
        onUpdateDailyWellnessGoal={onUpdateDailyWellnessGoal}
      />

      {/* D3 7-Day Mood Intensity Trend & Category Mood Distribution */}
      <D3MoodPulseChart entries={entries} />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left Column: Visual Area charts & Radar alignment matrix */}
        <div className="lg:col-span-8 space-y-6">
          
          {/* Sentiment & Mood Trends Section: 30-Day Daily Average Sentiment Line Chart */}
          <div
            data-testid="bento-sentiment-line-chart-card"
            className={
              fullscreenChart === "sentiment"
                ? "fixed inset-4 sm:inset-8 z-50 bg-white dark:bg-[#0E1017] p-6 sm:p-8 rounded-3xl border border-gray-200 dark:border-neutral-800 shadow-2xl flex flex-col justify-between space-y-5 text-left overflow-y-auto"
                : "bg-white dark:bg-[#0E1017] p-5 sm:p-6 rounded-3xl border border-gray-100 dark:border-neutral-800/60 shadow-xs space-y-5 text-left"
            }
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-gray-100 dark:border-neutral-800">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                  <TrendingUp className="w-4 h-4" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-bold text-neutral-800 dark:text-neutral-100 uppercase tracking-wider text-[11px]">
                      {moodTrendsTimeframe === "30d"
                        ? "30-Day Sentiment Score Trend"
                        : moodTrendsTimeframe === "7d"
                          ? "7-Day Sentiment Score Trend"
                          : "All-Time Sentiment Score Trend"}
                    </h3>
                    <span className="text-neutral-300 dark:text-neutral-700" aria-hidden="true">·</span>
                    <span
                      data-preserve-sentiment="true"
                      className={`text-[10px] font-mono font-semibold ${
                        !moodTrendsSummary.isDemo
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-amber-600 dark:text-amber-400"
                      }`}
                    >
                      {!moodTrendsSummary.isDemo ? "Live Journal Data" : "30-Day Trajectory Preview"}
                    </span>
                  </div>
                  <p className="text-[10px] text-neutral-500 dark:text-neutral-400 mt-0.5">
                    Tracks daily average sentiment score of journal entries over the last 30 days to visualize emotional progress.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
                {/* Timeframe Toggle: 30 Days (default) | 7 Days | All Time */}
                <div className="flex items-center gap-0.5 bg-gray-50 dark:bg-neutral-900 p-0.5 rounded-lg border border-gray-100 dark:border-neutral-800 text-[10px]">
                  <button
                    type="button"
                    onClick={() => setMoodTrendsTimeframe("30d")}
                    className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      moodTrendsTimeframe === "30d"
                        ? "bg-white dark:bg-[#0E1017] text-neutral-900 dark:text-neutral-100 shadow-2xs font-semibold"
                        : "text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200"
                    }`}
                  >
                    Last 30 Days
                  </button>
                  <button
                    type="button"
                    onClick={() => setMoodTrendsTimeframe("7d")}
                    className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      moodTrendsTimeframe === "7d"
                        ? "bg-white dark:bg-[#0E1017] text-neutral-900 dark:text-neutral-100 shadow-2xs font-semibold"
                        : "text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200"
                    }`}
                  >
                    Last 7 Days
                  </button>
                  <button
                    type="button"
                    onClick={() => setMoodTrendsTimeframe("all")}
                    className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      moodTrendsTimeframe === "all"
                        ? "bg-white dark:bg-[#0E1017] text-neutral-900 dark:text-neutral-100 shadow-2xs font-semibold"
                        : "text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200"
                    }`}
                  >
                    All Time
                  </button>
                </div>

                {/* Metric Switcher: Sentiment Score (1..10) vs Polarity (-1..+1) */}
                <div className="flex items-center gap-0.5 bg-gray-50 dark:bg-neutral-900 p-0.5 rounded-lg border border-gray-100 dark:border-neutral-800 text-[10px]">
                  <button
                    type="button"
                    onClick={() => setSentimentMetricView("score")}
                    className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      sentimentMetricView === "score"
                        ? "bg-white dark:bg-[#0E1017] text-neutral-900 dark:text-neutral-100 shadow-2xs font-semibold"
                        : "text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200"
                    }`}
                  >
                    Score (1–10)
                  </button>
                  <button
                    type="button"
                    onClick={() => setSentimentMetricView("polarity")}
                    className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      sentimentMetricView === "polarity"
                        ? "bg-white dark:bg-[#0E1017] text-neutral-900 dark:text-neutral-100 shadow-2xs font-semibold"
                        : "text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200"
                    }`}
                  >
                    Polarity (-1..+1)
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setFullscreenChart(fullscreenChart === "sentiment" ? null : "sentiment")
                  }
                  aria-label={
                    fullscreenChart === "sentiment"
                      ? "Exit fullscreen sentiment chart"
                      : "Expand sentiment chart"
                  }
                  title={
                    fullscreenChart === "sentiment"
                      ? "Exit fullscreen"
                      : "Expand chart"
                  }
                  className="p-1.5 rounded-lg border border-gray-200 dark:border-neutral-800 bg-gray-50 dark:bg-neutral-900 text-neutral-500 hover:text-neutral-800 dark:text-neutral-400 dark:hover:text-neutral-100 transition-colors cursor-pointer"
                >
                  {fullscreenChart === "sentiment" ? (
                    <Minimize2 className="w-3.5 h-3.5" />
                  ) : (
                    <Maximize2 className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>

            {/* Unboxed Key Sentiment Indicators */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-1">
              <div>
                <span className="text-[10px] uppercase font-bold tracking-widest text-neutral-400 dark:text-neutral-500 block">
                  {moodTrendsTimeframe === "30d" ? "30-Day Avg Score" : "Daily Avg Score"}
                </span>
                <div className="flex items-baseline gap-1 mt-0.5 font-mono tabular-nums">
                  <span className="text-xl font-bold text-neutral-900 dark:text-neutral-100">
                    {sentimentMetricView === "score"
                      ? moodTrendsSummary.avgScore !== null
                        ? `${moodTrendsSummary.avgScore}`
                        : "—"
                      : moodTrendsSummary.activeDays > 0
                        ? moodTrendsSummary.netPolarity > 0
                          ? `+${moodTrendsSummary.netPolarity}`
                          : `${moodTrendsSummary.netPolarity}`
                        : "—"}
                  </span>
                  {moodTrendsSummary.avgScore !== null && (
                    <span className="text-[11px] text-neutral-400">
                      {sentimentMetricView === "score" ? "/10" : "pol"}
                    </span>
                  )}
                </div>
                <span className="text-[9px] text-neutral-400 mt-0.5 block truncate">
                  {moodTrendsSummary.avgScore === null
                    ? "No logs in timeframe"
                    : moodTrendsSummary.avgScore >= 7
                      ? "Consistently elevated"
                      : moodTrendsSummary.avgScore >= 5
                        ? "Steady & balanced"
                        : "Reflective recovery"}
                </span>
              </div>

              <div>
                <span className="text-[10px] uppercase font-bold tracking-widest text-neutral-400 dark:text-neutral-500 block">
                  Active Days
                </span>
                <div className="flex items-baseline gap-1 mt-0.5 font-mono tabular-nums">
                  <span className="text-xl font-bold text-neutral-900 dark:text-neutral-100">
                    {moodTrendsSummary.activeDays}
                  </span>
                  <span className="text-[11px] text-neutral-400">
                    /{moodTrendsSummary.totalDays}d
                  </span>
                </div>
                <span className="text-[9px] text-neutral-400 mt-0.5 block truncate tabular-nums">
                  {Math.round((moodTrendsSummary.activeDays / Math.max(moodTrendsSummary.totalDays, 1)) * 100)}% consistency
                </span>
              </div>

              <div>
                <span className="text-[10px] uppercase font-bold tracking-widest text-neutral-400 dark:text-neutral-500 block">
                  Peak Sentiment Day
                </span>
                <div className="flex items-baseline gap-1 mt-0.5 font-mono tabular-nums">
                  <span
                    data-preserve-sentiment="true"
                    className="text-xl font-bold text-emerald-600 dark:text-emerald-400"
                  >
                    {sentimentMetricView === "score"
                      ? moodTrendsSummary.peakScore !== null
                        ? `${moodTrendsSummary.peakScore}`
                        : "—"
                      : moodTrendsSummary.peakPolarity !== null
                        ? moodTrendsSummary.peakPolarity > 0
                          ? `+${moodTrendsSummary.peakPolarity}`
                          : `${moodTrendsSummary.peakPolarity}`
                        : "—"}
                  </span>
                  {(sentimentMetricView === "score"
                    ? moodTrendsSummary.peakScore !== null
                    : moodTrendsSummary.peakPolarity !== null) && (
                    <span className="text-[11px] text-neutral-400">
                      {sentimentMetricView === "score" ? "/10" : "pol"}
                    </span>
                  )}
                </div>
                <span className="text-[9px] text-neutral-400 mt-0.5 block truncate">
                  Highest daily average
                </span>
              </div>

              <div>
                <span className="text-[10px] uppercase font-bold tracking-widest text-neutral-400 dark:text-neutral-500 block">
                  Dominant Tone
                </span>
                <div className="mt-0.5">
                  <span className="text-base font-bold text-neutral-900 dark:text-neutral-100 block truncate">
                    {moodTrendsSummary.dominantMood.startsWith("#") ||
                    moodTrendsSummary.dominantMood.includes(" ")
                      ? moodTrendsSummary.dominantMood
                      : `#${moodTrendsSummary.dominantMood}`}
                  </span>
                </div>
                <span className="text-[9px] text-neutral-400 mt-0.5 block truncate font-mono tabular-nums">
                  +{moodTrendsSummary.positiveCount} · ={moodTrendsSummary.neutralCount} · -{moodTrendsSummary.negativeCount}
                </span>
              </div>
            </div>

            {/* Recharts LineChart */}
            {!moodTrendsSummary.isDemo && moodTrendsSummary.activeDays === 0 ? (
              <div className="h-64 sm:h-72 rounded-2xl border border-dashed border-gray-200 dark:border-neutral-800 bg-gray-50/50 dark:bg-neutral-900/40 flex flex-col items-center justify-center p-6 text-center space-y-2">
                <TrendingUp className="w-5 h-5 text-neutral-400" />
                <p className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
                  No journal entries recorded in this {moodTrendsTimeframe === "7d" ? "7-day" : "30-day"} window yet.
                </p>
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400 max-w-sm">
                  Add a reflection today or switch to All Time to plot your historical daily average sentiment score.
                </p>
              </div>
            ) : (
              <div className={fullscreenChart === "sentiment" ? "flex-1 min-h-[340px]" : "h-64 sm:h-72"}>
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={moodTrendsData}
                    margin={{ top: 12, right: 14, left: -20, bottom: 4 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="#94a3b8"
                      strokeOpacity={0.22}
                    />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 9 }}
                      stroke="#888"
                      tickLine={false}
                      interval={moodTrendsTimeframe === "30d" ? 2 : 0}
                    />
                    <YAxis
                      domain={sentimentMetricView === "polarity" ? [-1, 1] : [1, 10]}
                      ticks={
                        sentimentMetricView === "polarity"
                          ? [-1, -0.5, 0, 0.5, 1]
                          : [2, 4, 6, 8, 10]
                      }
                      stroke="#888"
                      tickLine={false}
                      tick={{ fontSize: 9 }}
                      tickFormatter={(val: number) => {
                        if (sentimentMetricView === "polarity") {
                          if (val === 1) return "+1.0";
                          if (val === 0) return "0.0";
                          if (val === -1) return "-1.0";
                          return val > 0 ? `+${val}` : `${val}`;
                        }
                        return `${val}`;
                      }}
                    />
                    <ReferenceLine
                      y={sentimentMetricView === "polarity" ? 0 : 5}
                      stroke="#9CA3AF"
                      strokeDasharray="4 4"
                      label={{
                        value: sentimentMetricView === "polarity" ? "Neutral (0.0)" : "Neutral Baseline (5.0)",
                        position: "insideTopRight",
                        fill: "#9CA3AF",
                        fontSize: 8,
                      }}
                    />
                    <Tooltip
                      content={({ active, payload, label }: any) => {
                        if (active && payload && payload.length) {
                          const data = payload[0].payload;
                          if (!data.hasLog) {
                            return (
                              <div className="bg-white dark:bg-[#0E1017] p-3 rounded-xl border border-gray-200 dark:border-neutral-800 shadow-xl text-left space-y-1 text-xs min-w-[190px]">
                                <div className="font-semibold text-neutral-800 dark:text-neutral-100 text-[11px]">
                                  {data.fullDate || label}
                                </div>
                                <p className="text-[10px] text-neutral-500 dark:text-neutral-400">
                                  No journal entries logged on this day.
                                </p>
                                {data.rollingScore !== null && (
                                  <div className="text-[10px] flex justify-between items-center font-mono tabular-nums pt-1 border-t border-gray-100 dark:border-neutral-800">
                                    <span className="text-neutral-500 dark:text-neutral-400">3-Day Rolling Avg:</span>
                                    <span className="text-purple-600 dark:text-purple-400 font-semibold">
                                      {sentimentMetricView === "score"
                                        ? `${data.rollingScore}/10`
                                        : data.rollingPolarity > 0
                                          ? `+${data.rollingPolarity}`
                                          : data.rollingPolarity}
                                    </span>
                                  </div>
                                )}
                              </div>
                            );
                          }

                          const scoreVal = data.score ?? 5;
                          const polarityVal = data.polarity ?? 0;
                          const isHigh = sentimentMetricView === "score" ? scoreVal >= 7.0 : polarityVal > 0.15;
                          const isLow = sentimentMetricView === "score" ? scoreVal <= 4.0 : polarityVal < -0.15;

                          const toneLabel = isHigh
                            ? "Uplifted / Positive"
                            : isLow
                              ? "Reflective / Challenging"
                              : "Balanced / Steady";
                          const toneColor = isHigh
                            ? "text-emerald-600 dark:text-emerald-400"
                            : isLow
                              ? "text-rose-600 dark:text-rose-400"
                              : "text-amber-600 dark:text-amber-400";

                          return (
                            <div
                              data-preserve-sentiment="true"
                              className="bg-white dark:bg-[#0E1017] p-3 rounded-xl border border-gray-200 dark:border-neutral-800 shadow-xl text-left space-y-1.5 text-xs min-w-[215px] max-w-[260px]"
                            >
                              <div className="flex items-center justify-between gap-2 border-b border-gray-100 dark:border-neutral-800 pb-1.5">
                                <span className="font-semibold text-neutral-800 dark:text-neutral-100 text-[11px]">
                                  {data.fullDate || label}
                                </span>
                                <span className={`font-mono tabular-nums text-[11px] font-bold ${toneColor}`}>
                                  {sentimentMetricView === "score"
                                    ? `${scoreVal}/10`
                                    : polarityVal > 0
                                      ? `+${polarityVal}`
                                      : polarityVal}
                                </span>
                              </div>
                              <div className="text-[10px] flex justify-between items-center">
                                <span className="text-neutral-500 dark:text-neutral-400">Daily Avg Sentiment:</span>
                                <span className={`font-semibold ${toneColor}`}>
                                  {toneLabel}
                                </span>
                              </div>
                              {data.rollingScore !== null && (
                                <div className="text-[10px] flex justify-between items-center font-mono tabular-nums">
                                  <span className="text-neutral-500 dark:text-neutral-400">3-Day Trend Avg:</span>
                                  <span className="text-purple-600 dark:text-purple-400 font-semibold">
                                    {sentimentMetricView === "score"
                                      ? `${data.rollingScore}/10`
                                      : data.rollingPolarity > 0
                                        ? `+${data.rollingPolarity}`
                                        : data.rollingPolarity}
                                  </span>
                                </div>
                              )}
                              {data.tags && data.tags.length > 0 && (
                                <div className="pt-1 border-t border-gray-100 dark:border-neutral-800/80">
                                  <span className="text-[9px] uppercase font-bold tracking-wider text-neutral-400 block mb-1">
                                    Mood Tags:
                                  </span>
                                  <div className="flex flex-wrap gap-1">
                                    {data.tags.map((t: string) => (
                                      <span key={t} className="text-[9px] font-mono text-neutral-600 dark:text-neutral-300">
                                        #{t}
                                      </span>
                                    ))}
                                  </div>
                                </div>
                              )}
                              <div className="pt-1 border-t border-gray-100 dark:border-neutral-800/80 flex items-center justify-between text-[10px] text-neutral-500 dark:text-neutral-400">
                                <span>{data.total} {data.total === 1 ? "entry" : "entries"}</span>
                                <div className="flex items-center gap-1 font-mono tabular-nums">
                                  <span className="text-emerald-600 dark:text-emerald-400 font-bold" title="Positive">
                                    +{data.positive}
                                  </span>
                                  <span>·</span>
                                  <span className="text-neutral-500" title="Neutral">
                                    ={data.neutral}
                                  </span>
                                  <span>·</span>
                                  <span className="text-rose-600 dark:text-rose-400 font-bold" title="Negative">
                                    -{data.negative}
                                  </span>
                                </div>
                              </div>
                            </div>
                          );
                        }
                        return null;
                      }}
                    />
                    <Line
                      type="monotone"
                      dataKey={sentimentMetricView === "polarity" ? "polarity" : "score"}
                      name={sentimentMetricView === "polarity" ? "Daily Avg Polarity" : "Daily Avg Sentiment Score"}
                      stroke="var(--theme-primary)"
                      strokeWidth={2.5}
                      connectNulls={true}
                      dot={{ r: 3.5, fill: "var(--theme-primary)", stroke: "var(--theme-surface)", strokeWidth: 1.5 }}
                      activeDot={{ r: 5.5, fill: "var(--theme-primary)", stroke: "var(--theme-surface)", strokeWidth: 2 }}
                    />
                    <Line
                      type="monotone"
                      dataKey={
                        sentimentMetricView === "polarity" ? "rollingPolarity" : "rollingScore"
                      }
                      name="3-Day Rolling Average"
                      stroke="var(--theme-accent)"
                      strokeWidth={1.8}
                      strokeDasharray="4 3"
                      connectNulls={true}
                      dot={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}

            {/* Legend & Emotional Progress Summary Bar */}
            <div className="pt-2 border-t border-gray-100 dark:border-neutral-800/80 flex flex-wrap items-center justify-between gap-2 text-[10px]">
              <div className="flex items-center gap-3">
                <span className="flex items-center gap-1.5 text-neutral-600 dark:text-neutral-400">
                  <span className="w-2.5 h-0.5 rounded-full block" style={{ backgroundColor: "var(--theme-primary)" }}></span>
                  <span>Daily Avg {sentimentMetricView === "polarity" ? "Polarity (-1..+1)" : "Sentiment Score (1–10)"}</span>
                </span>
                <span className="flex items-center gap-1.5 text-neutral-600 dark:text-neutral-400">
                  <span className="w-2.5 h-0.5 rounded-full border-t-2 border-dashed block" style={{ borderColor: "var(--theme-accent)" }}></span>
                  <span>3-Day Rolling Trend</span>
                </span>
              </div>

              <div
                data-preserve-sentiment="true"
                className="flex flex-wrap items-center gap-1.5 font-mono tabular-nums text-neutral-500 dark:text-neutral-400"
              >
                {moodTrendsSummary.trendDelta !== null && (
                  <>
                    <span>
                      Progress:{" "}
                      <strong
                        className={
                          moodTrendsSummary.trendDelta > 0
                            ? "text-emerald-600 dark:text-emerald-400"
                            : moodTrendsSummary.trendDelta < 0
                              ? "text-rose-600 dark:text-rose-400"
                              : "text-neutral-600 dark:text-neutral-300"
                        }
                      >
                        {moodTrendsSummary.trendDelta > 0
                          ? `+${moodTrendsSummary.trendDelta}`
                          : moodTrendsSummary.trendDelta}
                      </strong>
                    </span>
                    <span aria-hidden="true">·</span>
                  </>
                )}
                <span>Net:</span>
                <span
                  className={`font-bold ${
                    moodTrendsSummary.netPolarity > 0.15
                      ? "text-emerald-600 dark:text-emerald-400"
                      : moodTrendsSummary.netPolarity < -0.15
                        ? "text-rose-600 dark:text-rose-400"
                        : "text-amber-600 dark:text-amber-400"
                  }`}
                >
                  {moodTrendsSummary.netPolarity > 0
                    ? `+${moodTrendsSummary.netPolarity}`
                    : moodTrendsSummary.netPolarity}{" "}
                  polarity
                </span>
                <span aria-hidden="true">·</span>
                <span>{moodTrendsSummary.activeDays} of {moodTrendsSummary.totalDays}d logged</span>
              </div>
            </div>
          </div>

          {/* Life Alignment Radar index */}
          <div className="bg-white dark:bg-[#0E1017] p-5 rounded-3xl border border-gray-100 dark:border-neutral-800/60 shadow-xs space-y-4">
            <div className="flex items-center gap-2">
              <Brain className="w-4 h-4 text-purple-500" />
              <span className="font-bold text-neutral-800 dark:text-neutral-100 uppercase tracking-wider text-[11px]">Life Alignment Index Matrix</span>
            </div>
            <div className="h-56 flex items-center justify-center">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart cx="50%" cy="50%" outerRadius="75%" data={alignmentRadarData}>
                  <PolarGrid stroke="#e5e7eb" className="dark:stroke-neutral-850" />
                  <PolarAngleAxis dataKey="name" tick={{ fontSize: 9, fill: "#888", fontWeight: "bold" }} />
                  <PolarRadiusAxis domain={[0, 10]} tick={{ fontSize: 8 }} />
                  <Radar name="Alignment" dataKey="value" stroke="#8B5CF6" fill="#8B5CF6" fillOpacity={0.3} />
                </RadarChart>
              </ResponsiveContainer>
            </div>
            <p className="text-[10px] text-neutral-400 leading-relaxed text-center">
              Reflects purpose development based on current Calling Compare matrices.
            </p>
          </div>

          {/* Habit Streak Visual Counter Card */}
          <div className="bg-white dark:bg-[#0E1017] p-5 rounded-3xl border border-gray-100 dark:border-neutral-800/60 shadow-xs space-y-4 text-left">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-gray-100 dark:border-neutral-850">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-amber-500/10 text-amber-500 dark:text-amber-400">
                  <Flame className="w-4 h-4 fill-amber-500/20" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-neutral-800 dark:text-neutral-100 uppercase tracking-wider text-[11px]">
                      Habit Streak Counter
                    </span>
                    <span
                      className={`text-[9px] font-mono font-bold px-2 py-0.5 rounded-full ${
                        habitStreakStats.isDemo
                          ? "bg-amber-50 dark:bg-amber-950/20 text-amber-600 dark:text-amber-400 border border-amber-100/30"
                          : habitStreakStats.currentStreak > 0
                            ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-100/50"
                            : "bg-neutral-100 dark:bg-neutral-800 text-neutral-500"
                      }`}
                    >
                      {habitStreakStats.isDemo
                        ? "Preview Streak"
                        : habitStreakStats.currentStreak > 0
                          ? "Active Streak"
                          : "Streak Inactive"}
                    </span>
                  </div>
                  <p className="text-[10px] text-neutral-400 mt-0.5">
                    Visually tracks consecutive days of journaling, showing a flame icon for ongoing streaks.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 self-start sm:self-auto shrink-0 font-mono text-xs">
                <span className="text-[11px] text-neutral-500 dark:text-neutral-400">
                  Best: <strong className="text-neutral-800 dark:text-neutral-200">{habitStreakStats.longestStreak} days</strong>
                </span>
                <span aria-hidden="true" className="text-neutral-300 dark:text-neutral-700">·</span>
                <span className="text-[11px] text-neutral-500 dark:text-neutral-400">
                  Total: <strong className="text-neutral-800 dark:text-neutral-200">{habitStreakStats.totalActiveDays}d active</strong>
                </span>
              </div>
            </div>

            {/* Main Streak Counter Row */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5 p-4 rounded-2xl bg-gradient-to-br from-amber-500/5 via-orange-500/5 to-transparent dark:from-amber-950/15 dark:via-orange-950/10 dark:to-transparent border border-amber-200/50 dark:border-amber-900/40">
              <div className="flex items-center gap-4">
                {/* Big Flame Icon Container */}
                <div className="relative w-14 h-14 rounded-2xl bg-gradient-to-br from-amber-500/25 to-orange-500/20 border border-amber-500/30 flex items-center justify-center text-amber-500 shadow-sm shrink-0">
                  <Flame
                    className={`w-7 h-7 fill-amber-500 ${
                      habitStreakStats.currentStreak > 0 ? "animate-pulse" : "opacity-40"
                    }`}
                  />
                  {habitStreakStats.currentStreak >= 7 && (
                    <span className="absolute -top-1 -right-1 w-3.5 h-3.5 bg-amber-500 rounded-full border-2 border-white dark:border-[#0E1017] flex items-center justify-center">
                      <span className="w-1.5 h-1.5 bg-white rounded-full animate-ping" />
                    </span>
                  )}
                </div>

                <div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-3xl font-black font-sans tracking-tight text-neutral-900 dark:text-neutral-100">
                      {habitStreakStats.currentStreak}
                    </span>
                    <span className="text-sm font-bold text-neutral-700 dark:text-neutral-300">
                      {habitStreakStats.currentStreak === 1 ? "Day Streak" : "Days Streak"}
                    </span>
                  </div>
                  <p className="text-xs font-medium text-amber-600 dark:text-amber-400 mt-0.5">
                    {habitStreakStats.streakStatus}
                  </p>
                </div>
              </div>

              {/* Last 7 Days Visual Streak Trail */}
              <div className="space-y-1.5">
                <span className="text-[10px] uppercase font-bold text-neutral-400 dark:text-neutral-500 tracking-wider block">
                  Last 7 Days Consistency Trail
                </span>
                <div className="flex items-center gap-1.5">
                  {habitStreakStats.weeklyDots.map((dot, idx) => (
                    <div
                      key={idx}
                      className={`flex flex-col items-center gap-1 p-1.5 rounded-xl border transition-all ${
                        dot.isToday
                          ? "border-amber-400 dark:border-amber-500/60 ring-2 ring-amber-500/20"
                          : "border-gray-150 dark:border-neutral-800"
                      } ${
                        dot.logged
                          ? "bg-amber-50 dark:bg-amber-950/30"
                          : "bg-gray-50/70 dark:bg-neutral-900/40"
                      }`}
                      title={`${dot.date}: ${dot.logged ? "Journaled" : "Missed"}${dot.isToday ? " (Today)" : ""}`}
                    >
                      <span className="text-[9px] font-mono font-semibold text-neutral-500 dark:text-neutral-400">
                        {dot.day}
                      </span>
                      <div
                        className={`w-6 h-6 rounded-lg flex items-center justify-center transition-all ${
                          dot.logged
                            ? "bg-amber-500 text-white shadow-2xs"
                            : "bg-neutral-200/60 dark:bg-neutral-800 text-neutral-400"
                        }`}
                      >
                        {dot.logged ? (
                          <Flame className="w-3.5 h-3.5 fill-current" />
                        ) : (
                          <span className="w-1.5 h-1.5 rounded-full bg-neutral-400 dark:bg-neutral-600" />
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Box 2: Habit pattern weekly visualization ratings */}
          <div className="bg-white dark:bg-[#0E1017] p-5 rounded-3xl border border-gray-100 dark:border-neutral-800/60 shadow-xs space-y-4">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-teal-500" />
              <span className="font-bold text-neutral-800 dark:text-neutral-100 uppercase tracking-wider text-[11px]">Weekly Habit & Focus Energy Grid</span>
            </div>
            <div className="h-52">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={habitConsistencyData} margin={{ top: 10, right: 5, left: -25, bottom: 0 }}>
                  <XAxis dataKey="day" stroke="#888" tickLine={false} tick={{ fontSize: 10 }} />
                  <YAxis domain={[0, 10]} stroke="#888" tickLine={false} tick={{ fontSize: 10 }} />
                  <Tooltip contentStyle={{ background: "#0e1017", border: "1px solid #333", fontSize: "10px", color: "#fff" }} />
                  <Bar dataKey="focus" fill="#0D9488" radius={[4, 4, 0, 0]} name="Focus State" />
                  <Bar dataKey="discipline" fill="#8B5CF6" radius={[4, 4, 0, 0]} name="Discipline Index" />
                  <Bar dataKey="energy" fill="#FBBF24" radius={[4, 4, 0, 0]} name="Energy Level" />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="flex justify-center gap-4 text-[10px]">
              <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-[#0D9488] block"></span>Focus</span>
              <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-[#8B5CF6] block"></span>Discipline</span>
              <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-[#FBBF24] block"></span>Energy</span>
            </div>
          </div>

          {/* Box 2.8: Dream Consistency & Lucid Calendar Visualization */}
          <div className="bg-white dark:bg-[#0E1017] p-5 rounded-3xl border border-gray-100 dark:border-neutral-800/60 shadow-xs space-y-4">
            {/* Header & Controls */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-gray-100 dark:border-neutral-850">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400">
                  <Calendar className="w-4 h-4" />
                </div>
                <div className="text-left">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-neutral-800 dark:text-neutral-100 uppercase tracking-wider text-[11px]">
                      Sleep Consistency & Lucid Dream Calendar
                    </span>
                    <span className={`text-[9px] font-mono font-bold px-2 py-0.5 rounded-full ${
                      activeMonthHasRealData 
                        ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-100/50" 
                        : "bg-amber-50 dark:bg-amber-950/20 text-amber-600 dark:text-amber-400 border border-amber-100/30"
                    }`}>
                      {activeMonthHasRealData ? "Live Dream Logs" : "Preview Calendar Data"}
                    </span>
                  </div>
                  <p className="text-[10px] text-neutral-400 mt-0.5">
                    Tracks daily dream recording frequency and highlights lucid dream states across the month.
                  </p>
                </div>
              </div>

              {/* Month Selector Controls */}
              <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
                <button 
                  onClick={handlePrevMonth}
                  className="p-1.5 rounded-lg border border-gray-200 dark:border-neutral-800 hover:bg-gray-50 dark:hover:bg-neutral-900 transition-colors text-neutral-600 dark:text-neutral-300"
                  title="Previous Month"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="text-xs font-bold font-mono px-2 py-1 bg-gray-50 dark:bg-neutral-900 rounded-lg border border-gray-150 dark:border-neutral-800 text-neutral-800 dark:text-neutral-200 min-w-[120px] text-center">
                  {calendarDate.toLocaleDateString("en-US", { month: "long", year: "numeric" })}
                </span>
                <button 
                  onClick={handleNextMonth}
                  className="p-1.5 rounded-lg border border-gray-200 dark:border-neutral-800 hover:bg-gray-50 dark:hover:bg-neutral-900 transition-colors text-neutral-600 dark:text-neutral-300"
                  title="Next Month"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <button
                  onClick={handleTodayMonth}
                  className="text-[10px] font-bold px-2.5 py-1.5 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/20 transition-colors border border-emerald-500/20"
                >
                  Today
                </button>
              </div>
            </div>

            {/* Consistency & Lucidity Summary Bar */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-left">
              <div className="bg-gray-50/50 dark:bg-neutral-900/50 p-3 rounded-2xl border border-gray-100 dark:border-neutral-850 flex items-center gap-3">
                <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-500 shrink-0">
                  <CheckCircle2 className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-[9px] uppercase font-bold text-neutral-400 block tracking-wider">Consistency</span>
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-sm font-bold text-neutral-800 dark:text-neutral-100">{monthStats.consistencyRate}%</span>
                    <span className="text-[10px] text-neutral-400 font-mono">({monthStats.dreamDaysCount}/{monthStats.totalDays}d)</span>
                  </div>
                </div>
              </div>

              <div className="bg-purple-50/30 dark:bg-purple-950/20 p-3 rounded-2xl border border-purple-100/40 dark:border-purple-900/30 flex items-center gap-3">
                <div className="p-2 rounded-xl bg-purple-500/15 text-purple-600 dark:text-purple-400 shrink-0">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-[9px] uppercase font-bold text-purple-600 dark:text-purple-400 block tracking-wider">Lucid Dreams</span>
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-sm font-bold text-purple-700 dark:text-purple-300">{monthStats.lucidDaysCount}</span>
                    <span className="text-[10px] text-purple-600/80 dark:text-purple-400/80 font-mono">({monthStats.lucidityRatio}% rate)</span>
                  </div>
                </div>
              </div>

              <div className="bg-amber-50/30 dark:bg-amber-950/20 p-3 rounded-2xl border border-amber-100/40 dark:border-amber-900/30 flex items-center gap-3">
                <div className="p-2 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 shrink-0">
                  <Flame className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-[9px] uppercase font-bold text-amber-600 dark:text-amber-400 block tracking-wider">Current Streak</span>
                  <div className="flex items-baseline gap-1">
                    <span className="text-sm font-bold text-amber-700 dark:text-amber-300">{monthStats.streak}</span>
                    <span className="text-[10px] text-amber-600/80 dark:text-amber-400/80 font-medium">Days</span>
                  </div>
                </div>
              </div>

              <div className="bg-gray-50/50 dark:bg-neutral-900/50 p-3 rounded-2xl border border-gray-100 dark:border-neutral-850 flex items-center gap-3">
                <div className="p-2 rounded-xl bg-blue-500/10 text-blue-500 shrink-0">
                  <Info className="w-4 h-4" />
                </div>
                <div className="text-[10px]">
                  <span className="uppercase font-bold text-neutral-400 block tracking-wider">Key Legend</span>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="flex items-center gap-1 text-[9px] text-emerald-600 dark:text-emerald-400 font-medium">
                      <span className="w-2 h-2 rounded-full bg-emerald-500 block"></span> Dream
                    </span>
                    <span className="flex items-center gap-1 text-[9px] text-purple-600 dark:text-purple-400 font-bold">
                      <span className="w-2 h-2 rounded-full bg-purple-500 block"></span> Lucid
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Calendar Grid */}
            <div className="space-y-1">
              {/* Day Names Row */}
              <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-neutral-400 uppercase tracking-wider py-1">
                <div>Sun</div>
                <div>Mon</div>
                <div>Tue</div>
                <div>Wed</div>
                <div>Thu</div>
                <div>Fri</div>
                <div>Sat</div>
              </div>

              {/* Calendar Cells Grid */}
              <div className="grid grid-cols-7 gap-1.5">
                {calendarDays.map((day, idx) => {
                  const isSelected = selectedDateStr === day.dateKey;

                  return (
                    <button
                      key={idx}
                      onClick={() => setSelectedDateStr(day.dateKey)}
                      className={`min-h-[58px] p-1.5 rounded-2xl flex flex-col justify-between text-left transition-all relative group ${
                        !day.isCurrentMonth ? "opacity-30 dark:opacity-20 hover:opacity-50" : "opacity-100"
                      } ${
                        day.hasLucid 
                          ? "bg-purple-900/15 dark:bg-purple-950/40 border-2 border-purple-500/80 shadow-xs shadow-purple-500/10 hover:border-purple-400" 
                          : day.hasDream 
                            ? "bg-emerald-500/10 dark:bg-emerald-950/30 border border-emerald-500/40 hover:border-emerald-400" 
                            : "bg-gray-50/60 dark:bg-neutral-900/30 border border-gray-100/80 dark:border-neutral-850 hover:bg-gray-100/50 dark:hover:bg-neutral-850/50"
                      } ${
                        day.isToday ? "ring-2 ring-emerald-500 ring-offset-2 dark:ring-offset-[#0E1017]" : ""
                      } ${
                        isSelected ? "scale-[1.02] ring-2 ring-purple-400 shadow-md z-10" : ""
                      }`}
                    >
                      {/* Top row in cell: Day number + Badges */}
                      <div className="flex justify-between items-center w-full">
                        <span className={`text-[11px] font-mono font-bold ${
                          day.hasLucid 
                            ? "text-purple-700 dark:text-purple-300" 
                            : day.hasDream 
                              ? "text-emerald-700 dark:text-emerald-300" 
                              : "text-neutral-600 dark:text-neutral-400"
                        }`}>
                          {day.dayNum}
                        </span>

                        {/* Badges for Lucid / Dream */}
                        {day.hasLucid ? (
                          <span className="flex items-center gap-0.5 bg-purple-500 text-white text-[8px] font-bold px-1 py-0.5 rounded-md shadow-xs animate-pulse-subtle" title="Lucid Dream Recorded">
                            <Star className="w-2.5 h-2.5 fill-current" />
                          </span>
                        ) : day.hasDream ? (
                          <span className="flex items-center gap-0.5 bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-[8px] font-bold px-1 py-0.5 rounded-md" title="Dream Recorded">
                            <Moon className="w-2.5 h-2.5" />
                          </span>
                        ) : null}
                      </div>

                      {/* Bottom info inside cell */}
                      <div className="mt-1">
                        {day.hasLucid ? (
                          <span className="text-[8px] uppercase tracking-tighter font-extrabold text-purple-600 dark:text-purple-300 block truncate">
                            Lucid State
                          </span>
                        ) : day.hasDream ? (
                          <span className="text-[8px] uppercase tracking-tighter font-bold text-emerald-600 dark:text-emerald-400 block truncate">
                            Logged
                          </span>
                        ) : (
                          <span className="text-[8px] text-neutral-300 dark:text-neutral-700 block">
                            —
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Selected Date Detail Drawer */}
            {selectedDayInfo && (
              <div className="mt-4 p-4 rounded-2xl bg-gray-50/80 dark:bg-neutral-900/80 border border-gray-200/80 dark:border-neutral-800 space-y-3 text-left">
                <div className="flex justify-between items-center border-b border-gray-200/50 dark:border-neutral-800 pb-2">
                  <div className="flex items-center gap-2">
                    <Calendar className="w-3.5 h-3.5 text-purple-500" />
                    <span className="font-bold text-xs text-neutral-800 dark:text-neutral-100">
                      {selectedDayInfo.date.toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric", year: "numeric" })}
                    </span>
                    {selectedDayInfo.isToday && (
                      <span className="text-[9px] bg-emerald-500 text-white font-bold px-1.5 py-0.5 rounded-full">Today</span>
                    )}
                  </div>
                  <button 
                    onClick={() => setSelectedDateStr(null)}
                    className="text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 p-1"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Real Entries for selected day */}
                {selectedDayInfo.entries.length > 0 ? (
                  <div className="space-y-3">
                    {selectedDayInfo.entries.map((entry, idx) => (
                      <div key={idx} className="bg-white dark:bg-[#07080b] p-3 rounded-xl border border-gray-150 dark:border-neutral-800 space-y-2">
                        <div className="flex justify-between items-start gap-2">
                          <h5 className="font-bold text-xs text-neutral-800 dark:text-neutral-100">
                            {entry.dreamDetails?.title || entry.summary || "Dream Log"}
                          </h5>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {entry.dreamDetails?.lucidityLevel && (
                              <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider ${
                                entry.dreamDetails.lucidityLevel === "fully" 
                                  ? "bg-purple-500 text-white shadow-xs" 
                                  : entry.dreamDetails.lucidityLevel === "partially" 
                                    ? "bg-purple-100 text-purple-800 dark:bg-purple-900/60 dark:text-purple-200" 
                                    : "bg-gray-100 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-400"
                              }`}>
                                {entry.dreamDetails.lucidityLevel} Lucid
                              </span>
                            )}
                            {entry.dreamDetails?.sleepQuality && (
                              <span className="text-[9px] font-medium bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-100/50 px-2 py-0.5 rounded-full capitalize">
                                Quality: {entry.dreamDetails.sleepQuality}
                              </span>
                            )}
                          </div>
                        </div>

                        {entry.dreamDetails?.keyEmotions && entry.dreamDetails.keyEmotions.length > 0 && (
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-[9px] text-neutral-400 font-bold uppercase">Emotions:</span>
                            {entry.dreamDetails.keyEmotions.map(e => (
                              <span key={e} className="text-[9px] bg-gray-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 px-1.5 py-0.5 rounded font-medium">
                                {e}
                              </span>
                            ))}
                          </div>
                        )}

                        {entry.dreamDetails?.symbols && (
                          <p className="text-[10px] text-neutral-500 dark:text-neutral-400 italic">
                            Symbols: "{entry.dreamDetails.symbols}"
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                ) : selectedDayInfo.demoEntries && selectedDayInfo.demoEntries.length > 0 ? (
                  <div className="space-y-3">
                    <div className="text-[10px] text-amber-600 dark:text-amber-400 font-bold bg-amber-50 dark:bg-amber-950/30 p-2 rounded-lg border border-amber-200/50">
                      Preview Demo Entry for this date:
                    </div>
                    {selectedDayInfo.demoEntries.map((demo, idx) => (
                      <div key={idx} className="bg-white dark:bg-[#07080b] p-3 rounded-xl border border-gray-150 dark:border-neutral-800 space-y-2">
                        <div className="flex justify-between items-start gap-2">
                          <h5 className="font-bold text-xs text-neutral-800 dark:text-neutral-100">
                            {demo.title}
                          </h5>
                          <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider ${
                            demo.isLucid ? "bg-purple-500 text-white shadow-xs" : "bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300"
                          }`}>
                            {demo.isLucid ? "Fully Lucid" : "Standard Dream"}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-[9px] text-neutral-400 font-bold uppercase">Emotions:</span>
                          {demo.emotions.map(e => (
                            <span key={e} className="text-[9px] bg-gray-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 px-1.5 py-0.5 rounded font-medium">
                              {e}
                            </span>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-3 text-neutral-400 italic text-[11px]">
                    No dream entry logged on this date. Maintaining a steady dream log increases recall speed and lucidity!
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Box 2.5: Dream Pattern Analytics (Observation of recurring archetypes) */}
          <div className="bg-white dark:bg-[#0E1017] p-5 rounded-3xl border border-gray-100 dark:border-neutral-800/60 shadow-xs space-y-4">
            <div className="flex justify-between items-center pb-2 border-b border-gray-50 dark:border-neutral-850">
              <div className="flex items-center gap-2">
                <Moon className="w-4 h-4 text-emerald-500" />
                <span className="font-bold text-neutral-800 dark:text-neutral-100 uppercase tracking-wider text-[11px]">Subconscious Archetypes & Dream Patterns</span>
              </div>
              <div className="flex items-center gap-2">
                <span className={`text-[9px] font-mono font-bold px-2 py-0.5 rounded-full ${
                  dreamPatterns.hasRealDreamData 
                    ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-100/50" 
                    : "bg-amber-50 dark:bg-amber-950/20 text-amber-600 dark:text-amber-400 border border-amber-100/30 animate-pulse"
                }`}>
                  {dreamPatterns.hasRealDreamData ? `Active Logs: ${dreamPatterns.totalDreamLogs}` : "Showing Demo Archetypes"}
                </span>
              </div>
            </div>

            <p className="text-[10px] text-neutral-450 leading-relaxed text-left">
              Aggregates lists of symbols, characters, and places entered across your dreams to help you easily spot and track repeating patterns.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1.5 text-left">
              
              {/* Category A: Symbols / Elements */}
              <div className="space-y-3 bg-gray-50/20 dark:bg-neutral-900/40 p-3 rounded-2xl border border-gray-100/50 dark:border-neutral-850/50">
                <div className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-bold text-[10px] uppercase tracking-wider border-b border-gray-150 dark:border-neutral-800 pb-1.5 font-sans">
                  <Eye className="w-3.5 h-3.5 animate-pulse-slow" />
                  <span>Symbols & Elements</span>
                </div>
                
                <div className="space-y-2 max-h-[160px] overflow-y-auto pr-0.5">
                  {dreamPatterns.symbols && dreamPatterns.symbols.length > 0 ? (
                    dreamPatterns.symbols.map((sym, i) => (
                      <div key={i} className="flex justify-between items-center text-[11px] bg-white dark:bg-[#07080b]/60 p-2 rounded-lg border border-gray-100 dark:border-neutral-850 hover:border-emerald-500/25 transition-all">
                        <span className="text-neutral-700 dark:text-neutral-300 capitalize truncate pr-2" title={sym.name}>{sym.name}</span>
                        <span className="shrink-0 font-mono text-[9px] font-bold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 px-1.5 py-0.5 rounded-md">
                          {sym.count}x
                        </span>
                      </div>
                    ))
                  ) : (
                    <div className="text-center py-4 text-neutral-455 italic text-[10px]">No symbols logged yet</div>
                  )}
                </div>
              </div>

              {/* Category B: Peoples / Animals */}
              <div className="space-y-3 bg-gray-50/20 dark:bg-neutral-900/40 p-3 rounded-2xl border border-gray-100/50 dark:border-neutral-850/50 font-sans">
                <div className="flex items-center gap-1.5 text-purple-600 dark:text-purple-405 font-bold text-[10px] uppercase tracking-wider border-b border-gray-150 dark:border-neutral-800 pb-1.5 font-sans">
                  <Users className="w-3.5 h-3.5" />
                  <span>People & Characters</span>
                </div>
                
                <div className="space-y-2 max-h-[160px] overflow-y-auto pr-0.5">
                  {dreamPatterns.people && dreamPatterns.people.length > 0 ? (
                    dreamPatterns.people.map((p, i) => (
                      <div key={i} className="flex justify-between items-center text-[11px] bg-white dark:bg-[#07080b]/60 p-2 rounded-lg border border-gray-100 dark:border-neutral-850 hover:border-purple-500/25 transition-all">
                        <span className="text-neutral-700 dark:text-neutral-300 capitalize truncate pr-2" title={p.name}>{p.name}</span>
                        <span className="shrink-0 font-mono text-[9px] font-bold bg-purple-50 dark:bg-purple-950/50 text-purple-600 dark:text-purple-400 px-1.5 py-0.5 rounded-md">
                          {p.count}x
                        </span>
                      </div>
                    ))
                  ) : (
                    <div className="text-center py-4 text-neutral-455 italic text-[10px]">No entities logged yet</div>
                  )}
                </div>
              </div>

              {/* Category C: Places / Locations */}
              <div className="space-y-3 bg-gray-50/20 dark:bg-neutral-900/40 p-3 rounded-2xl border border-gray-100/50 dark:border-neutral-850/50 font-sans">
                <div className="flex items-center gap-1.5 text-blue-600 dark:text-blue-400 font-bold text-[10px] uppercase tracking-wider border-b border-gray-150 dark:border-neutral-800 pb-1.5 font-sans">
                  <MapPin className="w-3.5 h-3.5" />
                  <span>Environments & Places</span>
                </div>
                
                <div className="space-y-2 max-h-[160px] overflow-y-auto pr-0.5">
                  {dreamPatterns.places && dreamPatterns.places.length > 0 ? (
                    dreamPatterns.places.map((place, i) => (
                      <div key={i} className="flex justify-between items-center text-[11px] bg-white dark:bg-[#07080b]/60 p-2 rounded-lg border border-gray-100 dark:border-neutral-850 hover:border-blue-500/25 transition-all">
                        <span className="text-neutral-700 dark:text-neutral-300 capitalize truncate pr-2" title={place.name}>{place.name}</span>
                        <span className="shrink-0 font-mono text-[9px] font-bold bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 px-1.5 py-0.5 rounded-md">
                          {place.count}x
                        </span>
                      </div>
                    ))
                  ) : (
                    <div className="text-center py-4 text-neutral-455 italic text-[10px]">No environments logged yet</div>
                  )}
                </div>
              </div>

            </div>
          </div>

          {/* Timelines: Chronological Purpose Evolution Timeline */}
          <div className="bg-white dark:bg-[#0E1017] p-6 rounded-3xl border border-gray-100 dark:border-neutral-800/60 shadow-xs space-y-5">
            <div className="flex items-center gap-2 border-b border-gray-55 dark:border-neutral-850 pb-3">
              <Calendar className="w-4 h-4 text-emerald-500" />
              <span className="font-bold text-neutral-800 dark:text-neutral-100 uppercase tracking-wider text-[11px]">Purpose Evolution Timeline</span>
            </div>
            
            <div className="relative pl-6 border-l-2 border-dashed border-gray-100 dark:border-neutral-850 space-y-6">
              {timelineNodes.map((node, index) => (
                <div key={node.id || index} className="relative space-y-1 text-left">
                  {/* Indicator Dot */}
                  <span className="absolute -left-[31px] top-1.5 w-4 h-4 rounded-full border-4 border-white dark:border-[#0E1017] bg-emerald-500 block shadow-inner"></span>
                  
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-mono font-bold px-2 py-0.5 bg-gray-55 dark:bg-neutral-900 border border-gray-100 dark:border-neutral-800 text-neutral-500 dark:text-neutral-400 rounded-full">
                      {node.category}
                    </span>
                    <span className="text-[10px] text-neutral-400 font-medium">
                      {node.date}
                    </span>
                  </div>

                  <h4 className="text-xs font-bold text-neutral-800 dark:text-neutral-200">
                    {node.title}
                  </h4>
                  
                  <p className="text-xs text-neutral-500 dark:text-neutral-450 leading-relaxed italic pr-2">
                    "{node.desc}"
                  </p>
                  
                  {node.target && (
                    <div className="flex items-center gap-1.5 text-[10px] text-emerald-600 dark:text-emerald-400 font-bold">
                      <ArrowRight className="w-3 h-3" />
                      <span>{node.target}</span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

        </div>

        {/* Right Column: Emotional Breakdown, Relationship mapper, AI Summaries */}
        <div className="lg:col-span-4 space-y-6">
          
          {/* AI Reflections Synthesis */}
          <div className="bg-white dark:bg-[#0E1017] p-5 rounded-3xl border border-gray-100 dark:border-neutral-800/60 shadow-xs space-y-4">
            <div className="flex justify-between items-center pb-2 border-b border-gray-50 dark:border-neutral-850">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-500 animate-pulse" />
                <span className="font-bold text-neutral-800 dark:text-neutral-100 uppercase tracking-wider text-[11px]">AI Synthesis & Insights</span>
              </div>
            </div>

            <p className="text-[11px] text-neutral-500 dark:text-neutral-400 leading-relaxed">
              Synthesizes latent relationships across dreams, habits, SWOT indices, and daily decisions using Google GenAI analysis.
            </p>

            {weeklyReviewText ? (
              <div className="p-4 rounded-2xl bg-amber-50/20 dark:bg-amber-950/20 border border-amber-100/50 dark:border-amber-900/40 text-xs text-neutral-700 dark:text-neutral-300 space-y-2.5 text-left leading-relaxed font-serif italic text-[13px]">
                {weeklyReviewText}
              </div>
            ) : (
              <div className="p-4 rounded-2xl bg-gray-50 dark:bg-neutral-900/60 border border-dashed border-gray-150 dark:border-neutral-850 text-center text-xs text-neutral-400 italic">
                No active synthesis report pulled for this week.
              </div>
            )}

            <button
              onClick={onGenerateWeeklyReview}
              disabled={isGeneratingWeekly}
              className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 dark:bg-emerald-600 dark:hover:bg-emerald-700 disabled:bg-neutral-300 text-white font-bold text-xs uppercase tracking-wider transition-all cursor-pointer flex items-center justify-center gap-2"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{isGeneratingWeekly ? "Synthesizing Patterns..." : "Synergize Weekly Insights"}</span>
            </button>
          </div>

          {/* Mood Distribution Radar Chart Card */}
          <div className="bg-white dark:bg-[#0E1017] p-5 rounded-3xl border border-gray-100 dark:border-neutral-800/60 shadow-xs space-y-4 text-left">
            <div className="flex justify-between items-center pb-2 border-b border-gray-50 dark:border-neutral-850">
              <div className="flex items-center gap-2">
                <Tag className="w-4 h-4 text-emerald-500" />
                <span className="font-bold text-neutral-800 dark:text-neutral-100 uppercase tracking-wider text-[11px]">
                  Mood Distribution
                </span>
              </div>
              <span
                className={`text-[9px] font-mono font-bold px-2 py-0.5 rounded-full ${
                  !moodDistributionMeta.isDemo
                    ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-100/50"
                    : "bg-amber-50 dark:bg-amber-950/20 text-amber-600 dark:text-amber-400 border border-amber-100/30"
                }`}
              >
                {!moodDistributionMeta.isDemo ? "Live Tags" : "Preview Distribution"}
              </span>
            </div>

            <p className="text-[10px] text-neutral-400 leading-relaxed">
              Visualizes the frequency and spread of mood tags across all recorded journal entries.
            </p>

            <div className="h-56 flex items-center justify-center">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart cx="50%" cy="50%" outerRadius="75%" data={moodDistributionData}>
                  <PolarGrid stroke="#e5e7eb" className="dark:stroke-neutral-800" />
                  <PolarAngleAxis
                    dataKey="mood"
                    tick={{ fontSize: 9, fill: "#888", fontWeight: "bold" }}
                  />
                  <PolarRadiusAxis domain={[0, "auto"]} tick={{ fontSize: 8 }} />
                  <Tooltip
                    content={({ active, payload }: any) => {
                      if (active && payload && payload.length) {
                        const data = payload[0].payload;
                        return (
                          <div className="bg-white dark:bg-[#0E1017] p-2.5 rounded-xl border border-gray-200 dark:border-neutral-800 shadow-xl text-left text-xs space-y-1">
                            <span className="font-semibold text-neutral-800 dark:text-neutral-100 text-[11px] block">
                              #{data.mood.toLowerCase()}
                            </span>
                            <div className="flex items-center justify-between gap-4 font-mono tabular-nums text-[11px]">
                              <span className="text-neutral-500 dark:text-neutral-400">Frequency:</span>
                              <span className="font-bold text-emerald-600 dark:text-emerald-400">
                                {data.count} {data.count === 1 ? "entry" : "entries"}
                              </span>
                            </div>
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                  <Radar
                    name="Tag Frequency"
                    dataKey="count"
                    stroke="#10B981"
                    fill="#10B981"
                    fillOpacity={0.35}
                  />
                </RadarChart>
              </ResponsiveContainer>
            </div>

            {/* Unboxed breakdown metadata */}
            <div className="pt-2 border-t border-gray-100 dark:border-neutral-800/80 flex flex-wrap items-center justify-between gap-2 text-[10px] text-neutral-500 dark:text-neutral-400 font-mono tabular-nums">
              <span>
                Top: <strong className="text-neutral-800 dark:text-neutral-200">#{moodDistributionMeta.topMood.toLowerCase()}</strong> ({moodDistributionMeta.topCount}x)
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {moodDistributionMeta.uniqueCount} unique {moodDistributionMeta.uniqueCount === 1 ? "tag" : "tags"}
              </span>
              <span aria-hidden="true">·</span>
              <span>{moodDistributionMeta.totalTags} tags</span>
            </div>
          </div>

          {/* Emotional Frequency sector split (Pie Chart) */}
          <div className="bg-white dark:bg-[#0E1017] p-5 rounded-3xl border border-gray-100 dark:border-neutral-800/60 shadow-xs space-y-4">
            <div className="flex items-center gap-1.5">
              <Heart className="w-4 h-4 text-rose-500" />
              <span className="font-bold text-neutral-800 dark:text-neutral-100 uppercase tracking-wider text-[11px]">Top Tracking emotions</span>
            </div>
            
            <div className="h-44 flex items-center justify-center">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={emotionalFrequencyData}
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={70}
                    paddingAngle={2}
                    dataKey="value"
                  >
                    {emotionalFrequencyData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ background: "#0e1017", border: "1px solid #333", fontSize: "10px", color: "#fff" }} />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div className="space-y-1.5">
              {emotionalFrequencyData.map((item, i) => (
                <div key={i} className="flex justify-between items-center text-xs">
                  <span className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full block" style={{ backgroundColor: item.color }}></span>
                    <span className="text-neutral-700 dark:text-neutral-300 font-medium">{item.name}</span>
                  </span>
                  <span className="font-mono text-[11px] font-bold text-neutral-500">{item.value} frequency</span>
                </div>
              ))}
            </div>
          </div>

          {/* RELATIONSHIP MAPPING: connected loops of habits, dreams, and purpose goals */}
          <div className="bg-white dark:bg-[#0E1017] p-5 rounded-3xl border border-gray-100 dark:border-neutral-800/60 shadow-xs space-y-4">
            <div className="flex items-center gap-1.5 pb-2 border-b border-gray-50 dark:border-neutral-850">
              <Workflow className="w-4 h-4 text-emerald-500" />
              <span className="font-bold text-neutral-800 dark:text-neutral-100 uppercase tracking-wider text-[11px]">Subconscious Correlation Maps</span>
            </div>

            <p className="text-[10px] text-neutral-400 leading-relaxed text-left">
              Maps causal relationships. Triggers emit emotional responses, driving behaviors, which cascade into dream cycles and strategic goals.
            </p>

            <div className="space-y-3 max-h-[300px] overflow-y-auto pr-1">
              {relationsList.map((rel, idx) => {
                const isWarning = rel.impact === "warning" || rel.impact === "negative";
                return (
                  <div 
                    key={idx} 
                    className={`p-3.5 rounded-2xl border text-left text-xs space-y-2 relative transition-all ${
                      isWarning 
                        ? "bg-rose-50/10 dark:bg-rose-950/10 border-rose-100/40 dark:border-rose-900/30" 
                        : "bg-emerald-50/10 dark:bg-emerald-950/10 border-emerald-100/40 dark:border-emerald-900/30"
                    }`}
                  >
                    <div className="font-bold text-neutral-800 dark:text-neutral-250 flex items-center justify-between">
                      <span className="line-clamp-1">{rel.source}</span>
                    </div>
                    
                    <div className="text-[10px] text-neutral-500 block">
                      {rel.sourceVal}
                    </div>

                    <div className="flex items-center gap-1.5 py-0.5 justify-center">
                      <span className="h-0.5 bg-neutral-200 dark:bg-neutral-800 flex-1"></span>
                      <span className="text-[9px] font-mono uppercase tracking-wider text-neutral-400 font-bold bg-neutral-50 dark:bg-neutral-900 border border-neutral-100 dark:border-neutral-850 px-2 py-0.5 rounded-full">
                        {rel.relType}
                      </span>
                      <span className="h-0.5 bg-neutral-200 dark:bg-neutral-800 flex-1"></span>
                    </div>

                    <div className="font-bold text-neutral-800 dark:text-neutral-200 block">
                      {rel.target}
                    </div>

                    <div className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                      <span className="w-1.5 h-1.5 bg-emerald-500 dark:bg-emerald-400 rounded-full block"></span>
                      <span>{rel.targetVal}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

        </div>

      </div>
    </div>
  );
}
