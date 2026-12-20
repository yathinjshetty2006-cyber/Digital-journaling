import { useState, useEffect, useMemo, useRef } from "react";
import {
  CoreMoodEmotion,
  CustomerMembership,
  DailyMoodCheckIn,
  JournalAudioNote,
  JournalCategory,
  JournalEntry,
  JournalTemplate,
  AppSettings,
  MerchantPaymentConfig,
  PaymentReceipt,
  DEFAULT_APP_SETTINGS,
  DEFAULT_THEME_CONFIG,
} from "./types";
import { DEFAULT_TEMPLATES } from "./data/defaultTemplates";
import { analyzeJournalEntry, generateEntryTlDrSummary, generateLifeStory, generateWeeklyReviewAnalysis, suggestCustomMoodTags } from "./services/gemini";
import { DateRangeFilter, EMPTY_DATE_RANGE, normalizeTag, parseEntryLocalDateKey, toLocalDateKey } from "./entrySearch";
import { extractCustomMoodTagsFromContent } from "./moodTagExtractor";
import {
  applyThemeToDocument,
  resolveEffectivePalette,
  sanitizeTypographyConfig,
} from "./themeSystem";
import TemplateStudio from "./components/TemplateStudio";
import JournalFormContainer from "./components/JournalFormContainer";
import DashboardAnalytics from "./components/DashboardAnalytics";
import ReflectionSidebar from "./components/ReflectionSidebar";
import LocalArchivalModal from "./components/LocalArchivalModal";
import PdfExportModal from "./components/PdfExportModal";
import FontStudioView, { FontStudioSubTab } from "./components/font-studio/FontStudioView";
import DesignExportModal from "./components/font-studio/DesignExportModal";
import {
  FontStudioState,
  createDefaultFontStudioState,
  extractCloudFontStudioPayload,
  loadUserFontBinary,
  mergeCloudFontStudioState,
  readFontStudioState,
  registerFontFaceInBrowser,
  writeFontStudioState,
} from "./fontStudio";
import VoiceDictationFab from "./components/VoiceDictationFab";
import BackgroundCanvas from "./components/BackgroundCanvas";
import DailyMoodCheckInWidget from "./components/DailyMoodCheckInWidget";
import DailyStreakCounterWidget from "./components/DailyStreakCounterWidget";
import SettingsHub, { SettingsTabId } from "./components/settings/SettingsHub";
import {
  isMerchantAdminEmail,
  mergePaymentReceipts,
  readLocalCustomerMembership,
  readLocalMerchantPaymentConfig,
  readLocalPaymentReceipts,
  writeLocalCustomerMembership,
  writeLocalMerchantPaymentConfig,
  writeLocalPaymentReceipts,
} from "./membership";
import {
  MOOD_CHECKIN_STORAGE_KEY,
  createDailyMoodCheckIn,
  getTodayMoodCheckIn,
  mergeMoodCheckIns,
  readLocalMoodCheckIns,
  upsertDailyMoodCheckIn,
  writeLocalMoodCheckIns,
} from "./moodCheckIn";
import {
  DueReminderAlert,
  evaluateDueReminders,
  formatReminderTime12h,
  markReminderDismissed,
  normalizeNotificationReminders,
  readDismissedReminderKeys,
} from "./reminders";
import { cn, hasGeneratedSummary, normalizeDailyReadingGoalMinutes, normalizeDailyWellnessGoal, normalizeDailyWellnessGoalFocus, normalizeReadingSpeed } from "./utils";
import { 
  auth, 
  ensureUserProfile,
  reconnectFirestoreNetwork,
  isCloudOfflineError,
  signInWithGoogle, 
  signOutUser, 
  subscribeUserProfile,
  updateUserDailyWellnessGoalInFirestore,
  subscribeUserEntries, 
  saveUserEntryToFirestore, 
  updateUserEntryFavoriteInFirestore,
  updateUserEntryReadLaterInFirestore,
  updateUserEntryReadStatusInFirestore,
  updateUserEntryAudioNoteInFirestore,
  updateUserEntrySummaryInFirestore,
  deleteUserEntryFromFirestore, 
  subscribeUserTemplates, 
  saveUserTemplatesToFirestore,
  subscribeUserMoodCheckIns,
  saveUserMoodCheckInToFirestore,
  fetchMerchantPaymentConfig,
  saveMerchantPaymentConfigToFirestore,
  subscribeUserMembership,
  saveUserMembershipToFirestore,
  subscribeUserFontStudioSettings,
  saveUserFontStudioSettingsToFirestore,
  subscribeUserPaymentReceipts,
  saveUserPaymentReceiptToFirestore,
  isFirestoreHealthy,
  subscribeFirestoreAssertionFailure
} from "./services/firebase";
import { onAuthStateChanged, User } from "firebase/auth";
import { 
  Archive,
  BadgeIndianRupee,
  Mic,
  Moon, 
  Heart, 
  Compass, 
  Sliders, 
  TrendingUp, 
  Smile, 
  BookOpen, 
  Sparkles, 
  Calendar,
  Settings, 
  SlidersHorizontal,
  Sun,
  Printer,
  ChevronDown,
  Layout,
  RefreshCw,
  Award,
  Cloud,
  CloudOff,
  LogIn,
  LogOut,
  User as UserIcon,
  Loader2,
  Tag,
  Plus,
  X,
  Check,
  Bell,
  Type
} from "lucide-react";

function buildDetailsInputForCategory(
  category: JournalCategory,
  formData: Record<string, any>
): Record<string, any> {
  const detailsInput: Record<string, any> = {};
  if (category === "Dream") {
    detailsInput.dreamDetails = {
      title: formData["dream-title"] || "Untitled Dream",
      timeWokeUp: formData["dream-time-woke"] || "",
      sleepQuality: formData["dream-sleep-qual"] || "good",
      dreamCategory: formData["dream-cat"] || "lucid",
      keyEmotions: formData["dream-emotions"] || [],
      otherEmotion: formData["dream-other-emotion"] || "",
      symbols: formData["dream-symbols"] || "",
      peopleOrAnimals: formData["dream-people-animals"] || "",
      places: formData["dream-places"] || "",
      meaningReflection: formData["dream-meaning"] || "",
      lucidityLevel: formData["dream-lucidity"] || "Not Aware",
      realityCheckUsed: formData["dream-rc"] || "",
      intensity: formData["dream-intensity"] || 5,
    };
  } else if (category === "Gratitude") {
    detailsInput.gratitudeDetails = {
      gratefulFor: formData["grat-points"] || "",
      smallWin: formData["grat-win"] || "",
      improvementGoal: formData["grat-goal"] || "",
    };
  } else if (category === "SWOT") {
    detailsInput.swotDetails = {
      objective: formData["swot-objective"] || "",
      strengths: formData["swot-grid"]?.strengths || [],
      weaknesses: formData["swot-grid"]?.weaknesses || [],
      opportunities: formData["swot-grid"]?.opportunities || [],
      threats: formData["swot-grid"]?.threats || [],
      strengthLevel: formData["swot-strength-lvl"] || 5,
      weaknessImpact: formData["swot-weakness-impact"] || 5,
      opportunityPotential: formData["swot-opp-potential"] || 5,
      threatSeverity: formData["swot-threat-sev"] || 5,
      reflection: formData["swot-reflection"] || "",
      actionPlan: formData["swot-action-plan"] || [],
    };
  } else if (category === "Calling") {
    detailsInput.callingDetails = {
      purpose: formData["calling-purpose"] || "",
      identityComparison: formData["calling-identity-table"] || [],
      emotionalTracker: formData["calling-emotion-table"] || [],
      callingSignals: formData["calling-signals"] || "",
      lifeAlignment: formData["calling-life-align"] || 5,
      mentalClarity: formData["calling-mental-clarity"] || 5,
      emotionalStability: formData["calling-emo-stability"] || 5,
      purposeDirection: formData["calling-purpose-dir"] || 5,
      disciplineConsistency: formData["calling-disc-consistency"] || 5,
      reflectionQuestions: [
        { question: "Reflection Answers", answer: formData["calling-refl-questions"] || "" },
      ],
      nextStep: formData["calling-next-step"] || "",
    };
  } else if (category === "Decision") {
    detailsInput.decisionDetails = {
      decisionTitle: formData["dec-title"] || "",
      optionsComparison: formData["dec-options"] || [],
      decisionHeatmap: formData["dec-heatmap"] || [],
      finalReflection: formData["dec-final-refl"] || "",
    };
  } else if (category === "Habit") {
    detailsInput.habitDetails = {
      habitName: formData["habit-name"] || "",
      triggerAnalysis: formData["habit-trigger-analysis"] || [],
      weeklyVisualization: formData["habit-weekly"] || [],
      insight: formData["habit-insight"] || "",
    };
  }
  return detailsInput;
}

const CATEGORIES: { id: JournalCategory; label: string; icon: any; color: string; desc: string }[] = [
  { id: 'Dream', label: 'Dream Log', icon: Moon, color: 'bg-emerald-500', desc: 'Sleep quality, lucidity patterns, symbols' },
  { id: 'Gratitude', label: 'Gratitude Points', icon: Heart, color: 'bg-rose-500', desc: 'Daily wins, micro-appreciations, improvements' },
  { id: 'SWOT', label: 'Strategic SWOT', icon: Compass, color: 'bg-blue-500', desc: 'Situation assessment, action matrices' },
  { id: 'Calling', label: 'Past vs Present Calling', icon: Sliders, color: 'bg-purple-500', desc: 'Path alignment, identity shifts, emotions' },
  { id: 'Decision', label: 'Decision Mapping', icon: TrendingUp, color: 'bg-amber-500', desc: 'Weighted options, ratings heatmap, choice direction' },
  { id: 'Habit', label: 'Habit Loops', icon: Smile, color: 'bg-teal-500', desc: 'Routines trigger, weekly consistency' }
];

export default function App() {
  const [activeTab, setActiveTab] = useState<'journal' | 'dashboard' | 'studio' | 'fonts' | 'settings'>('journal');
  
  // App Settings & Background Configuration (includes custom theme & typography persistence)
  const [settings, setSettings] = useState<AppSettings>(() => {
    try {
      const saved = localStorage.getItem("app_settings");
      if (!saved) {
        const legacyTheme = localStorage.getItem("theme");
        if (legacyTheme === "light" || legacyTheme === "dark") {
          return { ...DEFAULT_APP_SETTINGS, theme: legacyTheme };
        }
        return DEFAULT_APP_SETTINGS;
      }
      const parsed = JSON.parse(saved);
      const rawThemeConfig = parsed?.themeConfig || {};
      return {
        ...DEFAULT_APP_SETTINGS,
        ...parsed,
        themeConfig: {
          ...DEFAULT_THEME_CONFIG,
          ...rawThemeConfig,
          colors: {
            ...DEFAULT_THEME_CONFIG.colors,
            ...(rawThemeConfig.colors || {}),
          },
          typography: sanitizeTypographyConfig(rawThemeConfig.typography),
        },
        savedCustomThemes: Array.isArray(parsed?.savedCustomThemes) ? parsed.savedCustomThemes : [],
        dailyWellnessGoal: normalizeDailyWellnessGoal(parsed?.dailyWellnessGoal),
        dailyWellnessGoalFocus: normalizeDailyWellnessGoalFocus(parsed?.dailyWellnessGoalFocus),
        readingSpeed: normalizeReadingSpeed(parsed?.readingSpeed),
        dailyReadingGoalMinutes: normalizeDailyReadingGoalMinutes(parsed?.dailyReadingGoalMinutes),
        reminders: normalizeNotificationReminders(parsed?.reminders),
      };
    } catch {
      return DEFAULT_APP_SETTINGS;
    }
  });

  // Sync settings changes to localStorage
  useEffect(() => {
    try {
      localStorage.setItem("app_settings", JSON.stringify(settings));
    } catch (e) {
      console.error("Failed to save settings:", e);
    }
  }, [settings]);

  const handleUpdateSetting = <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
  };

  const handleUpdateDailyWellnessGoal = (target: number, focus: string) => {
    const safeGoal = normalizeDailyWellnessGoal(target);
    const safeFocus = normalizeDailyWellnessGoalFocus(focus);
    setSettings((prev) => ({
      ...prev,
      dailyWellnessGoal: safeGoal,
      dailyWellnessGoalFocus: safeFocus,
    }));
    if (user) {
      updateUserDailyWellnessGoalInFirestore(user.uid, safeGoal, safeFocus).catch((err) => {
        if (isCloudOfflineError(err)) {
          setIsCloudOffline(true);
        } else {
          console.error("Failed to sync Daily Wellness Goal to cloud:", err);
        }
      });
    }
  };

  const handleImportEntries = (importedEntries: JournalEntry[]) => {
    setEntries((prev) => {
      const existingIds = new Set(prev.map((e) => e.id));
      const newItems = importedEntries.filter((e) => !existingIds.has(e.id));
      const combined = [...newItems, ...prev];
      localStorage.setItem("wellness_entries", JSON.stringify(combined));

      if (user) {
        for (const item of newItems) {
          saveUserEntryToFirestore(user.uid, item).catch((err) => {
            if (isCloudOfflineError(err)) {
              setIsCloudOffline(true);
            } else {
              console.error("Cloud import sync error:", err);
            }
          });
        }
      }
      return combined;
    });
  };

  const handleClearAllData = () => {
    setEntries([]);
    setTemplates(DEFAULT_TEMPLATES);
    setMoodCheckIns([]);
    localStorage.removeItem("wellness_entries");
    localStorage.removeItem("journal_templates");
    localStorage.removeItem(MOOD_CHECKIN_STORAGE_KEY);
  };

  const [selectedCategory, setSelectedCategory] = useState<JournalCategory>(() => {
    return settings.defaultCategory || 'Dream';
  });
  const [content, setContent] = useState("");
  const [draftMoodTags, setDraftMoodTags] = useState<string[]>([]);
  const [customTagInput, setCustomTagInput] = useState("");
  const [aiSuggestedDraftTags, setAiSuggestedDraftTags] = useState<string[]>([]);
  const [isSuggestingTags, setIsSuggestingTags] = useState(false);
  const [lastSavedTagsFeedback, setLastSavedTagsFeedback] = useState<{
    entryId: string;
    moodTags: string[];
    suggestedMoodTags: string[];
  } | null>(null);
  const [sidebarSelectedTags, setSidebarSelectedTags] = useState<string[]>([]);
  const [sidebarDateRange, setSidebarDateRange] = useState<DateRangeFilter>(EMPTY_DATE_RANGE);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [isArchivalModalOpen, setIsArchivalModalOpen] = useState(false);
  const [isArchivalPdfModalOpen, setIsArchivalPdfModalOpen] = useState(false);

  // Firebase Auth State
  const [user, setUser] = useState<User | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isCloudOffline, setIsCloudOffline] = useState(false);
  const [cloudRetryTick, setCloudRetryTick] = useState(0);

  // Custom Typography & Creative Export Studio (user-scoped local metadata + private IndexedDB binaries)
  const [fontStudioState, setFontStudioState] = useState<FontStudioState>(() =>
    createDefaultFontStudioState()
  );
  const [fontStudioInitialTab, setFontStudioInitialTab] =
    useState<FontStudioSubTab>("library");
  const [designExportEntry, setDesignExportEntry] = useState<JournalEntry | null>(
    null
  );
  const [fontStudioCloudStatus, setFontStudioCloudStatus] = useState<
    "local" | "syncing" | "synced"
  >("local");
  const fontStudioUid = user?.uid ?? null;
  const fontStudioSyncTimerRef = useRef<number | null>(null);
  const lastFontStudioSignatureRef = useRef<string>("");

  useEffect(() => {
    const hydrated = readFontStudioState(fontStudioUid);
    setFontStudioState(hydrated);
    lastFontStudioSignatureRef.current = "";
    if (!fontStudioUid) {
      setFontStudioCloudStatus("local");
    }

    let cancelled = false;
    const owner = fontStudioUid || "local";
    (async () => {
      for (const font of hydrated.fonts) {
        if (cancelled) return;
        const binary = await loadUserFontBinary(owner, font.id);
        if (binary && !cancelled) {
          await registerFontFaceInBrowser(font, binary);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [fontStudioUid]);

  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.style.setProperty(
        "--journal-default-font",
        fontStudioState.defaultFontFamily
      );
    }
  }, [fontStudioState.defaultFontFamily]);

  const scheduleFontStudioCloudSync = (nextState: FontStudioState, uid: string) => {
    if (!isFirestoreHealthy()) {
      setFontStudioCloudStatus("local");
      return;
    }
    const payload = extractCloudFontStudioPayload(nextState);
    const { updatedAt: _ts, ...comparable } = payload;
    const sig = JSON.stringify(comparable);
    if (sig === lastFontStudioSignatureRef.current) return;

    if (fontStudioSyncTimerRef.current) {
      window.clearTimeout(fontStudioSyncTimerRef.current);
    }
    setFontStudioCloudStatus("syncing");
    fontStudioSyncTimerRef.current = window.setTimeout(() => {
      if (!isFirestoreHealthy()) {
        setFontStudioCloudStatus("local");
        return;
      }
      saveUserFontStudioSettingsToFirestore(uid, payload)
        .then(() => {
          lastFontStudioSignatureRef.current = sig;
          setFontStudioCloudStatus("synced");
        })
        .catch((err) => {
          if (isCloudOfflineError(err)) {
            setIsCloudOffline(true);
            setFontStudioCloudStatus("local");
          } else {
            console.error("Failed to sync Font Studio presets:", err);
            setFontStudioCloudStatus("local");
          }
        });
    }, 1200);
  };

  useEffect(() => {
    return () => {
      if (fontStudioSyncTimerRef.current) {
        window.clearTimeout(fontStudioSyncTimerRef.current);
      }
    };
  }, []);

  const handleUpdateFontStudioState = (next: FontStudioState) => {
    const saved = writeFontStudioState(next, fontStudioUid);
    setFontStudioState(saved);
    if (fontStudioUid) {
      scheduleFontStudioCloudSync(saved, fontStudioUid);
    }
  };

  const handleOpenFontStudio = (subTab: FontStudioSubTab = "design") => {
    setFontStudioInitialTab(subTab);
    setActiveTab("fonts");
  };

  // Load custom templates list
  const [templates, setTemplates] = useState<JournalTemplate[]>(() => {
    const saved = localStorage.getItem("journal_templates");
    return saved ? JSON.parse(saved) : DEFAULT_TEMPLATES;
  });

  // Load completed logs
  const [entries, setEntries] = useState<JournalEntry[]>(() => {
    const saved = localStorage.getItem("wellness_entries");
    return saved ? JSON.parse(saved) : [];
  });

  // Load daily mood check-ins
  const [moodCheckIns, setMoodCheckIns] = useState<DailyMoodCheckIn[]>(() =>
    readLocalMoodCheckIns()
  );

  useEffect(() => {
    writeLocalMoodCheckIns(moodCheckIns);
  }, [moodCheckIns]);

  const hasCheckedInToday = useMemo(
    () => Boolean(getTodayMoodCheckIn(moodCheckIns)),
    [moodCheckIns]
  );

  const hasJournaledToday = useMemo(() => {
    const todayKey = toLocalDateKey(new Date());
    return entries.some(
      (entry) => parseEntryLocalDateKey(entry.timestamp) === todayKey
    );
  }, [entries]);

  const [dismissedReminderKeys, setDismissedReminderKeys] = useState<string[]>(
    () => readDismissedReminderKeys()
  );
  const [dueReminders, setDueReminders] = useState<DueReminderAlert[]>([]);
  const [testReminderBanner, setTestReminderBanner] =
    useState<DueReminderAlert | null>(null);
  const browserNotifiedKeysRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const runEvaluation = () => {
      const normalized = normalizeNotificationReminders(settings.reminders);
      const nextDue = evaluateDueReminders({
        reminders: normalized,
        hasCheckedInToday,
        hasJournaledToday,
        dismissedKeys: dismissedReminderKeys,
      });
      setDueReminders(nextDue);

      if (
        (normalized.deliveryChannel === "browser" ||
          normalized.deliveryChannel === "both") &&
        typeof window !== "undefined" &&
        "Notification" in window &&
        window.Notification.permission === "granted"
      ) {
        for (const alert of nextDue) {
          if (browserNotifiedKeysRef.current.has(alert.key)) continue;
          browserNotifiedKeysRef.current.add(alert.key);
          try {
            new window.Notification(alert.title, { body: alert.body });
          } catch {
            // Ignore browser Notification failures in restricted iframes
          }
        }
      }
    };

    runEvaluation();
    const timer = window.setInterval(runEvaluation, 30000);
    return () => window.clearInterval(timer);
  }, [
    settings.reminders,
    hasCheckedInToday,
    hasJournaledToday,
    dismissedReminderKeys,
  ]);

  const handleDismissReminder = (alert: DueReminderAlert) => {
    if (testReminderBanner && testReminderBanner.key === alert.key) {
      setTestReminderBanner(null);
      return;
    }
    setDismissedReminderKeys(markReminderDismissed(alert.key));
  };

  const handleTriggerTestReminder = (kind: "mood" | "journal") => {
    const normalized = normalizeNotificationReminders(settings.reminders);
    const todayKey = toLocalDateKey(new Date());
    const scheduledTime =
      kind === "mood"
        ? normalized.moodCheckInTime
        : normalized.journalReflectionTime;
    setTestReminderBanner({
      kind,
      key: `test:${kind}:${Date.now()}`,
      dateKey: todayKey,
      scheduledTime,
      title:
        kind === "mood"
          ? "Test · Daily Mood Check-In"
          : "Test · Daily Reflection Habit",
      body:
        kind === "mood"
          ? `Scheduled for ${formatReminderTime12h(scheduledTime)} · Capture how you're arriving today.`
          : `Scheduled for ${formatReminderTime12h(scheduledTime)} · Write a reflection to keep your streak alive.`,
    });
  };

  const [settingsRequestedTab, setSettingsRequestedTab] =
    useState<SettingsTabId | null>(null);
  const [merchantConfig, setMerchantConfig] = useState<MerchantPaymentConfig>(
    () => readLocalMerchantPaymentConfig()
  );
  const [customerMembership, setCustomerMembership] =
    useState<CustomerMembership>(() => readLocalCustomerMembership());
  const [paymentReceipts, setPaymentReceipts] = useState<PaymentReceipt[]>(() =>
    readLocalPaymentReceipts(null)
  );

  useEffect(() => {
    setPaymentReceipts(readLocalPaymentReceipts(fontStudioUid));
  }, [fontStudioUid]);

  useEffect(() => {
    writeLocalMerchantPaymentConfig(merchantConfig);
  }, [merchantConfig]);

  useEffect(() => {
    writeLocalCustomerMembership(customerMembership);
  }, [customerMembership]);

  useEffect(() => {
    writeLocalPaymentReceipts(paymentReceipts, fontStudioUid);
  }, [paymentReceipts, fontStudioUid]);

  // Switch gracefully to offline/local mode if Firestore trips an internal SDK assertion
  useEffect(() => {
    return subscribeFirestoreAssertionFailure(() => {
      setIsCloudOffline(true);
      setIsSyncing(false);
    });
  }, []);

  // Load public membership checkout config (/appConfig/membership) via one-time read
  useEffect(() => {
    let cancelled = false;
    if (!isFirestoreHealthy()) return;

    fetchMerchantPaymentConfig()
      .then((cloudConfig) => {
        if (!cancelled && cloudConfig.isConfigured) {
          setMerchantConfig(cloudConfig);
        }
      })
      .catch((err) => {
        if (!cancelled && isCloudOfflineError(err)) {
          setIsCloudOffline(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [cloudRetryTick]);

  const handleSaveMerchantConfig = async (nextConfig: MerchantPaymentConfig) => {
    setMerchantConfig(nextConfig);
    if (user && isMerchantAdminEmail(user.email)) {
      try {
        await saveMerchantPaymentConfigToFirestore(user.uid, nextConfig);
      } catch (err) {
        if (isCloudOfflineError(err)) {
          setIsCloudOffline(true);
        } else {
          throw err;
        }
      }
    }
  };

  const handleSaveCustomerMembership = async (
    nextMembership: CustomerMembership
  ) => {
    setCustomerMembership(nextMembership);
    if (user) {
      try {
        await saveUserMembershipToFirestore(user.uid, nextMembership);
      } catch (err) {
        if (isCloudOfflineError(err)) {
          setIsCloudOffline(true);
        } else {
          throw err;
        }
      }
    }
  };

  const handleSavePaymentReceipt = async (receipt: PaymentReceipt) => {
    setPaymentReceipts((prev) => mergePaymentReceipts([receipt, ...prev], []));
    if (user) {
      try {
        await saveUserPaymentReceiptToFirestore(user.uid, receipt);
      } catch (err) {
        if (isCloudOfflineError(err)) {
          setIsCloudOffline(true);
        } else {
          console.error("Failed to sync payment receipt:", err);
        }
      }
    }
  };

  // Listen for Firebase Auth Changes
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setIsAuthLoading(false);
      if (!currentUser) {
        setIsCloudOffline(false);
      }
    });
    return () => unsubscribe();
  }, []);

  // Automatically retry cloud sync when the browser regains internet connectivity
  useEffect(() => {
    const handleOnline = () => {
      if (user) {
        setCloudRetryTick((prev) => prev + 1);
      }
    };
    window.addEventListener("online", handleOnline);
    return () => window.removeEventListener("online", handleOnline);
  }, [user]);

  // Sync with Firestore when authenticated user is present (keyed on primitive uid)
  const activeUserUid = user?.uid ?? null;
  useEffect(() => {
    if (!user || !activeUserUid) return;
    if (!isFirestoreHealthy()) {
      setIsCloudOffline(true);
      setIsSyncing(false);
      return;
    }

    let isCancelled = false;
    let unsubProfile: (() => void) | undefined;
    let unsubEntries: (() => void) | undefined;
    let unsubTemplates: (() => void) | undefined;
    let unsubMoodCheckIns: (() => void) | undefined;
    let unsubMembership: (() => void) | undefined;
    let unsubFontStudio: (() => void) | undefined;
    let unsubReceipts: (() => void) | undefined;
    const pendingBackupTimers: number[] = [];
    let initialEntriesSynced = false;
    let initialProfileSynced = false;
    let initialCheckInsSynced = false;

    const scheduleBackup = (task: () => Promise<void>) => {
      const timerId = window.setTimeout(() => {
        if (isCancelled || !isFirestoreHealthy()) return;
        task().catch((err) => {
          if (isCloudOfflineError(err)) {
            if (!isCancelled) setIsCloudOffline(true);
          } else {
            console.error("Initial local-to-cloud backup failed:", err);
          }
        });
      }, 0);
      pendingBackupTimers.push(timerId);
    };

    const startCloudSync = async () => {
      setIsSyncing(true);
      try {
        await reconnectFirestoreNetwork();
        if (isCancelled || !isFirestoreHealthy()) return;
        // Ensure parent /users/{userId} Master Gate exists before subcollection reads/writes
        const profileStatus = await ensureUserProfile(user);
        if (isCancelled || !isFirestoreHealthy()) return;

        if (profileStatus === "offline") {
          setIsCloudOffline(true);
          setIsSyncing(false);
          return;
        }

        setIsCloudOffline(false);

        unsubProfile = subscribeUserProfile(
          activeUserUid,
          (prefs) => {
            if (isCancelled) return;
            if (
              prefs.dailyWellnessGoal !== undefined ||
              prefs.dailyWellnessGoalFocus !== undefined
            ) {
              initialProfileSynced = true;
              setSettings((prev) => ({
                ...prev,
                dailyWellnessGoal:
                  prefs.dailyWellnessGoal ?? prev.dailyWellnessGoal,
                dailyWellnessGoalFocus:
                  prefs.dailyWellnessGoalFocus ?? prev.dailyWellnessGoalFocus,
              }));
            } else if (!initialProfileSynced) {
              initialProfileSynced = true;
              const rawLocalSettings = localStorage.getItem("app_settings");
              if (rawLocalSettings) {
                try {
                  const parsedLocal = JSON.parse(rawLocalSettings);
                  const localGoal = normalizeDailyWellnessGoal(parsedLocal?.dailyWellnessGoal);
                  const localFocus = normalizeDailyWellnessGoalFocus(parsedLocal?.dailyWellnessGoalFocus);
                  if (localGoal !== 1 || localFocus.length > 0) {
                    scheduleBackup(() =>
                      updateUserDailyWellnessGoalInFirestore(activeUserUid, localGoal, localFocus)
                    );
                  }
                } catch {
                  // Ignore malformed local settings
                }
              }
            }
          },
          (err) => {
            if (isCloudOfflineError(err)) {
              setIsCloudOffline(true);
            } else {
              console.error("Cloud profile sync error:", err);
            }
          }
        );

        unsubEntries = subscribeUserEntries(
          activeUserUid,
          (cloudEntries) => {
            if (isCancelled) return;
            setIsCloudOffline(false);
            if (!initialEntriesSynced) {
              initialEntriesSynced = true;
              // If user wrote local entries prior to first sign-in and cloud is empty, back them up outside onSnapshot
              if (cloudEntries.length === 0) {
                const rawLocal = localStorage.getItem("wellness_entries");
                try {
                  const localItems: JournalEntry[] = rawLocal ? JSON.parse(rawLocal) : [];
                  if (localItems.length > 0) {
                    scheduleBackup(async () => {
                      for (const item of localItems) {
                        if (isCancelled || !isFirestoreHealthy()) break;
                        await saveUserEntryToFirestore(activeUserUid, item);
                      }
                    });
                  }
                } catch {
                  // Ignore malformed local entries
                }
              }
            }
            setEntries(cloudEntries);
            setIsSyncing(false);
          },
          (err) => {
            if (isCloudOfflineError(err)) {
              setIsCloudOffline(true);
            } else {
              console.error("Cloud entry sync error:", err);
            }
            setIsSyncing(false);
          }
        );

        unsubTemplates = subscribeUserTemplates(
          activeUserUid,
          (cloudTemplates) => {
            if (!isCancelled) {
              setTemplates(cloudTemplates);
            }
          },
          (err) => {
            if (isCloudOfflineError(err)) {
              setIsCloudOffline(true);
            } else {
              console.error("Cloud template sync error:", err);
            }
          }
        );

        unsubMoodCheckIns = subscribeUserMoodCheckIns(
          activeUserUid,
          (cloudCheckIns) => {
            if (isCancelled) return;
            setIsCloudOffline(false);
            if (!initialCheckInsSynced) {
              initialCheckInsSynced = true;
              const localCheckIns = readLocalMoodCheckIns();
              if (localCheckIns.length > 0) {
                const cloudByDate = new Map(
                  cloudCheckIns.map((item) => [item.dateKey, item])
                );
                const toBackup = localCheckIns.filter((localItem) => {
                  const cloudItem = cloudByDate.get(localItem.dateKey);
                  const localTime = new Date(localItem.recordedAt).getTime();
                  const cloudTime = cloudItem
                    ? new Date(cloudItem.recordedAt).getTime()
                    : -1;
                  return (
                    !cloudItem ||
                    (!Number.isNaN(localTime) &&
                      (Number.isNaN(cloudTime) || localTime > cloudTime))
                  );
                });
                if (toBackup.length > 0) {
                  scheduleBackup(async () => {
                    for (const localItem of toBackup) {
                      if (isCancelled || !isFirestoreHealthy()) break;
                      await saveUserMoodCheckInToFirestore(activeUserUid, localItem);
                    }
                  });
                }
              }
            }
            setMoodCheckIns((prev) => mergeMoodCheckIns(prev, cloudCheckIns));
          },
          (err) => {
            if (isCloudOfflineError(err)) {
              setIsCloudOffline(true);
            } else {
              console.error("Cloud mood check-in sync error:", err);
            }
          }
        );

        unsubMembership = subscribeUserMembership(
          activeUserUid,
          (cloudMembership) => {
            if (!isCancelled && cloudMembership.planId !== "free") {
              setCustomerMembership(cloudMembership);
            }
          },
          (err) => {
            if (isCloudOfflineError(err)) {
              setIsCloudOffline(true);
            } else {
              console.error("Cloud membership sync error:", err);
            }
          }
        );

        unsubFontStudio = subscribeUserFontStudioSettings(
          activeUserUid,
          (cloudFontStudio) => {
            if (isCancelled) return;
            if (!cloudFontStudio) {
              setFontStudioCloudStatus("synced");
              return;
            }
            const localNow = readFontStudioState(activeUserUid);
            const merged = mergeCloudFontStudioState(
              localNow,
              cloudFontStudio,
              activeUserUid
            );
            const payload = extractCloudFontStudioPayload(merged);
            const { updatedAt: _ts, ...comparable } = payload;
            lastFontStudioSignatureRef.current = JSON.stringify(comparable);
            writeFontStudioState(merged, activeUserUid);
            setFontStudioState(merged);
            setFontStudioCloudStatus("synced");
          },
          (err) => {
            if (isCloudOfflineError(err)) {
              setIsCloudOffline(true);
              setFontStudioCloudStatus("local");
            } else {
              console.error("Cloud Font Studio sync error:", err);
              setFontStudioCloudStatus("local");
            }
          }
        );

        unsubReceipts = subscribeUserPaymentReceipts(
          activeUserUid,
          (cloudReceipts) => {
            if (isCancelled) return;
            setPaymentReceipts((prev) =>
              mergePaymentReceipts(prev, cloudReceipts)
            );
          },
          (err) => {
            if (isCloudOfflineError(err)) {
              setIsCloudOffline(true);
            } else {
              console.error("Cloud payment receipt sync error:", err);
            }
          }
        );
      } catch (err) {
        if (isCloudOfflineError(err)) {
          if (!isCancelled) {
            setIsCloudOffline(true);
            setIsSyncing(false);
          }
        } else {
          console.error("Failed to initialize cloud profile:", err);
          if (!isCancelled) {
            setIsSyncing(false);
            setValidationError("Unable to initialize cloud sync. Check account verification.");
          }
        }
      }
    };

    startCloudSync();

    return () => {
      isCancelled = true;
      pendingBackupTimers.forEach((id) => window.clearTimeout(id));
      if (unsubProfile) unsubProfile();
      if (unsubEntries) unsubEntries();
      if (unsubTemplates) unsubTemplates();
      if (unsubMoodCheckIns) unsubMoodCheckIns();
      if (unsubMembership) unsubMembership();
      if (unsubFontStudio) unsubFontStudio();
      if (unsubReceipts) unsubReceipts();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeUserUid, cloudRetryTick]);

  // AI Summaries & Coach responses state
  const [lifeStory, setLifeStory] = useState("Start logging patterns across your calling comparison grid and habit trackers to see your narrative map organize.");
  const [weeklyReviewText, setWeeklyReviewText] = useState(() => {
    return localStorage.getItem("weekly_review_insight") || "";
  });
  const [isGeneratingWeekly, setIsGeneratingWeekly] = useState(false);

  // Unified Light / Dark / System Theme Resolution & Application-Wide CSS Tokens
  const [systemPrefersDark, setSystemPrefersDark] = useState<boolean>(() => {
    if (typeof window !== "undefined" && window.matchMedia) {
      return window.matchMedia("(prefers-color-scheme: dark)").matches;
    }
    return true;
  });

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const listener = (event: MediaQueryListEvent) => setSystemPrefersDark(event.matches);
    media.addEventListener("change", listener);
    return () => media.removeEventListener("change", listener);
  }, []);

  const resolvedTheme: "light" | "dark" =
    settings.theme === "system"
      ? systemPrefersDark
        ? "dark"
        : "light"
      : settings.theme;

  const activeThemeConfig = settings.themeConfig || DEFAULT_THEME_CONFIG;
  const activePalette = useMemo(
    () => resolveEffectivePalette(activeThemeConfig, resolvedTheme),
    [activeThemeConfig, resolvedTheme]
  );

  const handleQuickToggleTheme = () => {
    const nextMode: "light" | "dark" = resolvedTheme === "light" ? "dark" : "light";
    setSettings((prev) => ({
      ...prev,
      theme: nextMode,
    }));
  };

  // Active form inputs draft
  const [formData, setFormData] = useState<Record<string, any>>({});

  useEffect(() => {
    localStorage.setItem("journal_templates", JSON.stringify(templates));
  }, [templates]);

  useEffect(() => {
    localStorage.setItem("wellness_entries", JSON.stringify(entries));
  }, [entries]);

  useEffect(() => {
    localStorage.setItem("theme", resolvedTheme);
    document.documentElement.classList.toggle("dark", resolvedTheme === "dark");
    applyThemeToDocument(activeThemeConfig, resolvedTheme);
  }, [resolvedTheme, activeThemeConfig]);

  // Set default values for the selected category template
  const activeTemplate = templates.find(t => t.category === selectedCategory && t.isActive !== false) || templates.find(t => t.category === selectedCategory);

  useEffect(() => {
    if (activeTemplate) {
      const initial: Record<string, any> = {};
      activeTemplate.fields.forEach(f => {
        initial[f.id] = f.defaultValue;
      });
      setFormData(initial);
      setContent("");
      setDraftMoodTags([]);
      setCustomTagInput("");
      setAiSuggestedDraftTags([]);
      setValidationError(null);
    }
  }, [selectedCategory, activeTemplate]);

  const handleUpdateTemplates = (updated: JournalTemplate[]) => {
    setTemplates(updated);
    if (user) {
      saveUserTemplatesToFirestore(user.uid, updated).catch((err) => {
        if (isCloudOfflineError(err)) {
          setIsCloudOffline(true);
        } else {
          console.error("Failed to sync templates to cloud:", err);
          setValidationError("Could not sync template updates to cloud.");
        }
      });
    }
  };

  const handleFieldChange = (fieldId: string, value: any) => {
    setFormData(prev => ({
      ...prev,
      [fieldId]: value
    }));
  };

  const draftDetailsInput = useMemo(
    () => buildDetailsInputForCategory(selectedCategory, formData),
    [selectedCategory, formData]
  );

  const compiledDraftNarrative = useMemo(() => {
    if (content.trim()) return content.trim();
    const mainDescField = activeTemplate?.fields.find(
      (f) => f.type === "textarea"
    );
    const mainDescValue = mainDescField ? formData[mainDescField.id] : "";
    return typeof mainDescValue === "string" ? mainDescValue.trim() : "";
  }, [content, activeTemplate, formData]);

  // Live content-analysis mood tag suggestions from current narrative + structured fields
  const suggestedDraftMoodTags = useMemo(() => {
    const live = extractCustomMoodTagsFromContent(
      compiledDraftNarrative,
      selectedCategory,
      draftDetailsInput
    );
    const selectedSet = new Set(draftMoodTags.map(normalizeTag));
    const combined = Array.from(
      new Set<string>([
        ...aiSuggestedDraftTags.map(normalizeTag),
        ...live.extractedTags,
        ...live.suggestedTags,
      ])
    ).filter((t) => Boolean(t) && !selectedSet.has(t));
    return combined.slice(0, 8);
  }, [
    compiledDraftNarrative,
    selectedCategory,
    draftDetailsInput,
    aiSuggestedDraftTags,
    draftMoodTags,
  ]);

  const handleToggleDraftTag = (rawTag: string) => {
    const canonical = normalizeTag(rawTag);
    if (!canonical) return;
    setDraftMoodTags((prev) =>
      prev.includes(canonical)
        ? prev.filter((t) => t !== canonical)
        : [...prev, canonical]
    );
  };

  const handleAddCustomDraftTag = () => {
    const canonical = normalizeTag(customTagInput);
    if (!canonical) return;
    setDraftMoodTags((prev) => (prev.includes(canonical) ? prev : [...prev, canonical]));
    setCustomTagInput("");
  };

  const handleSuggestTagsWithAi = async () => {
    setIsSuggestingTags(true);
    try {
      const tags = await suggestCustomMoodTags(
        compiledDraftNarrative,
        selectedCategory,
        draftDetailsInput
      );
      setAiSuggestedDraftTags(tags);
    } finally {
      setIsSuggestingTags(false);
    }
  };

  const handleQuickFilterByTag = (rawTag: string) => {
    const canonical = normalizeTag(rawTag);
    if (!canonical) return;
    setSidebarSelectedTags((prev) =>
      prev.includes(canonical)
        ? prev.filter((t) => t !== canonical)
        : [...prev, canonical]
    );
  };

  const handleRecordMoodCheckIn = (
    emotion: CoreMoodEmotion,
    intensity: number,
    note: string
  ) => {
    const nextCheckIn = createDailyMoodCheckIn(emotion, { intensity, note });
    setMoodCheckIns((prev) => upsertDailyMoodCheckIn(prev, nextCheckIn));
    if (user) {
      saveUserMoodCheckInToFirestore(user.uid, nextCheckIn).catch((err) => {
        if (isCloudOfflineError(err)) {
          setIsCloudOffline(true);
        } else {
          console.error("Failed to sync daily mood check-in to cloud:", err);
        }
      });
    }
  };

  // Compile full entries
  const handleSaveEntry = async () => {
    setValidationError(null);
    if (!activeTemplate) return;

    const mainDescField = activeTemplate.fields.find(f => f.type === "textarea");
    const mainDescValue = mainDescField ? formData[mainDescField.id] : "";

    let compiledNarrative = content.trim();
    if (!compiledNarrative && typeof mainDescValue === "string") {
      compiledNarrative = mainDescValue;
    }

    // SWOT / Decision / Habit target validations
    if (selectedCategory === "SWOT" && !formData["swot-objective"]?.trim()) {
      setValidationError("Please specify the SWOT analysis Objective Situation.");
      return;
    }
    if (selectedCategory === "Decision" && !formData["dec-title"]?.trim()) {
      setValidationError("Please specify a Decision Title.");
      return;
    }
    if (selectedCategory === "Habit" && !formData["habit-name"]?.trim()) {
      setValidationError("Please specify a Habit or Pattern under analysis.");
      return;
    }

    setIsAnalyzing(true);
    const detailsInput = buildDetailsInputForCategory(selectedCategory, formData);

    try {
      // Analyze narrative with server-side Gemini + content mood extractor
      const analysis = await analyzeJournalEntry(
        compiledNarrative,
        selectedCategory,
        detailsInput,
        settings.aiSynthesisDepth
      );

      // Merge user-selected/custom draft mood tags with automatically extracted mood tags
      const mergedMoodTags = Array.from(
        new Set<string>([
          ...draftMoodTags.map(normalizeTag).filter(Boolean),
          ...(analysis.moodTags || []).map(normalizeTag).filter(Boolean),
        ])
      ).slice(0, 10);

      const finalEntry: JournalEntry = {
        id: crypto.randomUUID(),
        timestamp: new Date().toISOString(),
        category: selectedCategory,
        content: compiledNarrative,
        sentiment: analysis.sentiment,
        moodTags: mergedMoodTags,
        summary: analysis.summary,
        isRead: false,
        ...detailsInput,
      };

      setEntries(prev => [finalEntry, ...prev]);
      if (user) {
        saveUserEntryToFirestore(user.uid, finalEntry).catch((syncErr) => {
          if (isCloudOfflineError(syncErr)) {
            setIsCloudOffline(true);
          } else {
            console.error("Cloud save error:", syncErr);
          }
        });
      }

      setLastSavedTagsFeedback({
        entryId: finalEntry.id,
        moodTags: mergedMoodTags,
        suggestedMoodTags: analysis.suggestedMoodTags || [],
      });

      // Auto-refresh narrative and draft mood tag context
      setContent("");
      setDraftMoodTags([]);
      setCustomTagInput("");
      setAiSuggestedDraftTags([]);
      if (activeTemplate) {
        const initial: Record<string, any> = {};
        activeTemplate.fields.forEach(f => {
          initial[f.id] = f.defaultValue;
        });
        setFormData(initial);
      }
    } catch (err) {
      console.error(err);
      setValidationError("Failed to reach AI analysis models, but saved entry with extracted content tags.");

      const fallback = extractCustomMoodTagsFromContent(
        compiledNarrative,
        selectedCategory,
        detailsInput
      );
      const fallbackMoodTags = Array.from(
        new Set<string>([
          ...draftMoodTags.map(normalizeTag).filter(Boolean),
          ...fallback.extractedTags,
        ])
      ).slice(0, 10);

      const offlineEntry: JournalEntry = {
        id: crypto.randomUUID(),
        timestamp: new Date().toISOString(),
        category: selectedCategory,
        content: compiledNarrative,
        sentiment: fallback.inferredSentiment,
        moodTags: fallbackMoodTags,
        summary: fallback.fallbackSummary,
        isRead: false,
        ...detailsInput,
      };
      setEntries(prev => [offlineEntry, ...prev]);
      setLastSavedTagsFeedback({
        entryId: offlineEntry.id,
        moodTags: fallbackMoodTags,
        suggestedMoodTags: fallback.suggestedTags,
      });
      if (user) {
        saveUserEntryToFirestore(user.uid, offlineEntry).catch((syncErr) => {
          if (isCloudOfflineError(syncErr)) {
            setIsCloudOffline(true);
          } else {
            console.error("Cloud fallback save error:", syncErr);
          }
        });
      }
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Duplicate an entry back into active form draft (Pre-populates values)
  const handleDuplicateEntry = (pastEntry: JournalEntry) => {
    setSelectedCategory(pastEntry.category);
    setContent(pastEntry.content);
    setDraftMoodTags((pastEntry.moodTags || []).map(normalizeTag).filter(Boolean));
    
    setTimeout(() => {
      // Pre-populate formData from the cloned past details fields
      const loadedData: Record<string, any> = {};
      
      if (pastEntry.category === "Dream" && pastEntry.dreamDetails) {
        const dd = pastEntry.dreamDetails;
        loadedData["dream-title"] = dd.title;
        loadedData["dream-time-woke"] = dd.timeWokeUp;
        loadedData["dream-sleep-qual"] = dd.sleepQuality;
        loadedData["dream-cat"] = dd.dreamCategory;
        loadedData["dream-emotions"] = dd.keyEmotions;
        loadedData["dream-other-emotion"] = dd.otherEmotion;
        loadedData["dream-symbols"] = dd.symbols;
        loadedData["dream-people-animals"] = dd.peopleOrAnimals || "";
        loadedData["dream-places"] = dd.places || "";
        loadedData["dream-meaning"] = dd.meaningReflection;
        loadedData["dream-lucidity"] = dd.lucidityLevel;
        loadedData["dream-rc"] = dd.realityCheckUsed;
        loadedData["dream-intensity"] = dd.intensity;
      } else if (pastEntry.category === "Gratitude" && pastEntry.gratitudeDetails) {
        const gd = pastEntry.gratitudeDetails;
        loadedData["grat-points"] = gd.gratefulFor;
        loadedData["grat-win"] = gd.smallWin;
        loadedData["grat-goal"] = gd.improvementGoal;
      } else if (pastEntry.category === "SWOT" && pastEntry.swotDetails) {
        const sd = pastEntry.swotDetails;
        loadedData["swot-objective"] = sd.objective;
        loadedData["swot-grid"] = {
          strengths: sd.strengths,
          weaknesses: sd.weaknesses,
          opportunities: sd.opportunities,
          threats: sd.threats
        };
        loadedData["swot-strength-lvl"] = sd.strengthLevel;
        loadedData["swot-weakness-impact"] = sd.weaknessImpact;
        loadedData["swot-opp-potential"] = sd.opportunityPotential;
        loadedData["swot-threat-sev"] = sd.threatSeverity;
        loadedData["swot-reflection"] = sd.reflection;
        loadedData["swot-action-plan"] = sd.actionPlan;
      } else if (pastEntry.category === "Calling" && pastEntry.callingDetails) {
        const cd = pastEntry.callingDetails;
        loadedData["calling-purpose"] = cd.purpose;
        loadedData["calling-identity-table"] = cd.identityComparison;
        loadedData["calling-emotion-table"] = cd.emotionalTracker;
        loadedData["calling-signals"] = cd.callingSignals;
        loadedData["calling-life-align"] = cd.lifeAlignment;
        loadedData["calling-mental-clarity"] = cd.mentalClarity;
        loadedData["loaded-emo-stability"] = cd.emotionalStability;
        loadedData["calling-purpose-dir"] = cd.purposeDirection;
        loadedData["calling-disc-consistency"] = cd.disciplineConsistency;
        loadedData["calling-refl-questions"] = cd.reflectionQuestions?.[0]?.answer || "";
        loadedData["calling-next-step"] = cd.nextStep;
      } else if (pastEntry.category === "Decision" && pastEntry.decisionDetails) {
        const dcd = pastEntry.decisionDetails;
        loadedData["dec-title"] = dcd.decisionTitle;
        loadedData["dec-options"] = dcd.optionsComparison;
        loadedData["dec-heatmap"] = dcd.decisionHeatmap;
        loadedData["dec-final-refl"] = dcd.finalReflection;
      } else if (pastEntry.category === "Habit" && pastEntry.habitDetails) {
        const hd = pastEntry.habitDetails;
        loadedData["habit-name"] = hd.habitName;
        loadedData["habit-trigger-analysis"] = hd.triggerAnalysis;
        loadedData["habit-weekly"] = hd.weeklyVisualization;
        loadedData["habit-insight"] = hd.insight;
      }
      
      setFormData(loadedData);
      setActiveTab("journal");
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }, 150);
  };

  const handleToggleFavorite = (id: string) => {
    const target = entries.find((e) => e.id === id);
    if (!target) return;
    const nextFavorite = !target.favorite;
    setEntries((prev) =>
      prev.map((e) => (e.id === id ? { ...e, favorite: nextFavorite } : e))
    );
    if (user) {
      updateUserEntryFavoriteInFirestore(user.uid, target, nextFavorite).catch((err) => {
        if (isCloudOfflineError(err)) {
          setIsCloudOffline(true);
        } else {
          console.error("Failed to sync favorite status to cloud:", err);
        }
      });
    }
  };

  const handleToggleReadLater = (id: string) => {
    const target = entries.find((e) => e.id === id);
    if (!target) return;
    const nextReadLater = !target.readLater;
    setEntries((prev) =>
      prev.map((e) => (e.id === id ? { ...e, readLater: nextReadLater } : e))
    );
    if (user) {
      updateUserEntryReadLaterInFirestore(user.uid, target, nextReadLater).catch((err) => {
        if (isCloudOfflineError(err)) {
          setIsCloudOffline(true);
        } else {
          console.error("Failed to sync Read Later bookmark to cloud:", err);
        }
      });
    }
  };

  const handleToggleReadStatus = (id: string) => {
    const target = entries.find((e) => e.id === id);
    if (!target) return;
    const nextIsRead = !target.isRead;
    setEntries((prev) =>
      prev.map((e) => (e.id === id ? { ...e, isRead: nextIsRead } : e))
    );
    if (user) {
      updateUserEntryReadStatusInFirestore(user.uid, target, nextIsRead).catch((err) => {
        if (isCloudOfflineError(err)) {
          setIsCloudOffline(true);
        } else {
          console.error("Failed to sync read status to cloud:", err);
        }
      });
    }
  };

  const handleSaveAudioNote = (
    id: string,
    audioNote: JournalAudioNote | undefined
  ) => {
    const target = entries.find((e) => e.id === id);
    if (!target) return;
    setEntries((prev) =>
      prev.map((e) => (e.id === id ? { ...e, audioNote } : e))
    );
    if (user) {
      updateUserEntryAudioNoteInFirestore(user.uid, target, audioNote).catch((err) => {
        if (isCloudOfflineError(err)) {
          setIsCloudOffline(true);
        } else {
          console.error("Failed to sync audio note to cloud:", err);
        }
      });
    }
  };

  const handleGenerateEntrySummary = async (targetEntry: JournalEntry) => {
    if (hasGeneratedSummary(targetEntry.summary)) {
      return;
    }

    const generatedSummary = await generateEntryTlDrSummary(
      targetEntry,
      settings.aiSynthesisDepth
    );

    setEntries((prev) =>
      prev.map((e) =>
        e.id === targetEntry.id ? { ...e, summary: generatedSummary } : e
      )
    );

    if (user) {
      updateUserEntrySummaryInFirestore(user.uid, targetEntry, generatedSummary).catch(
        (err) => {
          if (isCloudOfflineError(err)) {
            setIsCloudOffline(true);
          } else {
            console.error("Failed to sync AI summary to cloud:", err);
          }
        }
      );
    }
  };

  const handleDeleteEntry = (id: string) => {
    setEntries(prev => prev.filter(e => e.id !== id));
    if (user) {
      deleteUserEntryFromFirestore(user.uid, id).catch((err) => {
        if (isCloudOfflineError(err)) {
          setIsCloudOffline(true);
        } else {
          console.error("Failed to delete entry from cloud:", err);
          setValidationError("Failed to delete entry from cloud storage.");
        }
      });
    }
  };

  // Generate systemic weekly insights based on all entries
  const handleGenerateWeeklyReview = async () => {
    setIsGeneratingWeekly(true);
    try {
      const summary = await generateWeeklyReviewAnalysis(entries);
      setWeeklyReviewText(summary);
      localStorage.setItem("weekly_review_insight", summary);
    } catch (err) {
      console.error(err);
      setWeeklyReviewText("Weekly alignment review model timed out. Save another log to renew caching.");
    } finally {
      setIsGeneratingWeekly(false);
    }
  };

  return (
    <div
      data-theme-active="true"
      data-theme-preset={activeThemeConfig.presetId}
      className={cn(
        "app-themed-root min-h-screen relative transition-colors duration-300",
        settings.privacyMode ? "privacy-mode-active" : ""
      )}
    >
      {/* Systematic Background Engine that surrounds and sits behind all components */}
      <BackgroundCanvas
        ambiance={settings.backgroundAmbiance}
        intensity={settings.backgroundIntensity}
        animated={settings.backgroundAnimation}
        theme={resolvedTheme}
        primaryColor={activePalette.primary}
        accentColor={activePalette.accent}
      />
      
      {/* Top Premium Navbar */}
      <nav className="app-themed-nav fixed top-0 left-0 right-0 z-40 bg-white/85 dark:bg-[#07090D]/85 backdrop-blur-md border-b border-gray-100 dark:border-neutral-900 px-3.5 sm:px-6 py-3 sm:py-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-2.5">
          
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="p-1.5 sm:p-2 bg-emerald-600 rounded-xl text-white block shrink-0">
              <BookOpen className="w-4 h-4 sm:w-5 sm:h-5" />
            </span>
            <div className="min-w-0">
              <h1 className="text-xs sm:text-sm font-bold tracking-tight font-sans text-neutral-800 dark:text-white truncate">
                Synergistic Journaling System
              </h1>
              <span className="hidden sm:block text-[10px] text-neutral-400 font-mono tracking-wider uppercase truncate">
                Subconscious Analysis Engine
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            
            {/* Desktop Nav switcher (mobile uses fixed bottom tab bar) */}
            <div className="hidden md:flex bg-gray-55 dark:bg-neutral-900 border border-gray-100 dark:border-neutral-850 p-1 rounded-2xl gap-1">
              {[
                { id: 'journal', label: 'Journal', icon: BookOpen },
                { id: 'dashboard', label: 'Dashboard', icon: Layout },
                { id: 'studio', label: 'Templates', icon: Settings },
                { id: 'fonts', label: 'Fonts', icon: Type },
                { id: 'settings', label: 'Settings', icon: SlidersHorizontal }
              ].map(t => {
                const isActive = activeTab === t.id;
                const Icon = t.icon;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActiveTab(t.id as any)}
                    className={cn(
                      "flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap shrink-0",
                      isActive 
                        ? "bg-white dark:bg-[#121620] text-neutral-805 dark:text-neutral-100 shadow-xs border border-gray-100/30 dark:border-neutral-800" 
                        : "text-neutral-450 hover:text-neutral-800 dark:hover:text-neutral-250 hover:bg-neutral-100/50 dark:hover:bg-neutral-850"
                    )}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Firebase Auth & Sync Status Control */}
            {isAuthLoading ? (
              <div className="p-2 text-neutral-400 animate-spin">
                <Loader2 className="w-4 h-4" />
              </div>
            ) : user ? (
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    if (isCloudOffline) {
                      setCloudRetryTick((prev) => prev + 1);
                    }
                  }}
                  title={
                    isCloudOffline
                      ? "Cloud backend unreachable — saved locally. Click to retry sync."
                      : isSyncing
                        ? "Synchronizing with Cloud Firestore"
                        : "Cloud Firestore synchronized"
                  }
                  className={cn(
                    "flex items-center gap-1.5 px-2.5 py-1 rounded-xl border text-xs font-semibold shrink-0 transition-colors",
                    isCloudOffline
                      ? "bg-amber-500/10 border-amber-500/25 text-amber-600 dark:text-amber-400 cursor-pointer hover:bg-amber-500/20"
                      : "bg-emerald-500/10 border-emerald-500/20 text-emerald-600 dark:text-emerald-400 cursor-default"
                  )}
                >
                  {isCloudOffline ? (
                    <CloudOff className="w-3.5 h-3.5" />
                  ) : (
                    <Cloud className="w-3.5 h-3.5" />
                  )}
                  <span className="hidden md:inline font-mono text-[11px]">
                    {isCloudOffline ? "Offline · Local" : isSyncing ? "Syncing..." : "Cloud Synced"}
                  </span>
                </button>

                <div className="flex items-center gap-2 pl-2 pr-1.5 py-1 rounded-xl bg-gray-100/80 dark:bg-neutral-850/80 border border-gray-200/70 dark:border-neutral-800 shadow-2xs shrink-0">
                  {user.photoURL ? (
                    <img 
                      src={user.photoURL} 
                      alt={user.displayName || "User"} 
                      className="w-6 h-6 rounded-full border border-emerald-500/50 object-cover shrink-0" 
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="w-6 h-6 rounded-full bg-emerald-600 text-white flex items-center justify-center font-bold text-[11px] shrink-0">
                      {user.email?.[0].toUpperCase() || "U"}
                    </div>
                  )}
                  <span className="text-xs font-medium text-neutral-700 dark:text-neutral-200 hidden lg:inline max-w-[120px] truncate">
                    {user.displayName || user.email?.split("@")[0]}
                  </span>
                  <button
                    onClick={() => signOutUser()}
                    className="p-1 rounded-lg text-neutral-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer flex items-center justify-center shrink-0"
                    title="Sign Out"
                  >
                    <LogOut className="w-3.5 h-3.5 stroke-[2.2] shrink-0" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2 shrink-0">
                <div className="hidden sm:flex items-center gap-1 px-2.5 py-1 rounded-xl bg-gray-100 dark:bg-neutral-900 border border-gray-200/50 dark:border-neutral-800 text-neutral-500 dark:text-neutral-400 text-[10px] font-mono shrink-0">
                  <CloudOff className="w-3 h-3" />
                  <span>Local Mode</span>
                </div>

                <button
                  onClick={async () => {
                    try {
                      setValidationError(null);
                      await signInWithGoogle();
                    } catch (err: any) {
                      if (err?.code !== "auth/popup-closed-by-user") {
                        setValidationError("Google sign-in could not complete. Ensure popups are allowed.");
                      }
                    }
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors shadow-xs cursor-pointer shrink-0"
                  title="Sign in with Google to sync journal entries with cloud"
                >
                  <LogIn className="w-3.5 h-3.5 shrink-0" />
                  <span>Sign In</span>
                </button>
              </div>
            )}

            <button
              type="button"
              data-testid="nav-membership-btn"
              onClick={() => {
                setSettingsRequestedTab("membership");
                setActiveTab("settings");
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 border border-gray-200 dark:border-neutral-800 rounded-xl text-xs font-semibold text-neutral-700 dark:text-neutral-200 bg-white/80 hover:border-emerald-400 dark:bg-[#0E1017] dark:hover:border-emerald-600 transition-all cursor-pointer shadow-2xs shrink-0 whitespace-nowrap"
              title="View ₹9/month customer membership and owner payment setup"
            >
              <BadgeIndianRupee className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
              <span className="hidden md:inline font-mono tabular-nums">₹9/mo Plus</span>
            </button>

            <button
              onClick={() => setIsArchivalModalOpen(true)}
              className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 border border-emerald-200 dark:border-emerald-800/60 rounded-xl text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50/70 hover:bg-emerald-100/80 dark:bg-emerald-950/30 dark:hover:bg-emerald-950/60 transition-all cursor-pointer shadow-2xs shrink-0"
              title="Export all journal entries as a CSV or JSON file for local archival"
              aria-label="Export journal entries"
            >
              <Archive className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span className="hidden sm:inline">Export</span>
            </button>

            <button 
              onClick={() => window.print()}
              className="hidden sm:inline-flex p-2 border border-gray-100 dark:border-neutral-800 rounded-xl text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-250 bg-white dark:bg-[#0E1017] cursor-pointer"
              title="Print Notebook Grid"
              aria-label="Print notebook grid"
            >
              <Printer className="w-3.5 h-3.5" />
            </button>

            <button
              onClick={handleQuickToggleTheme}
              aria-label={resolvedTheme === "light" ? "Switch to Dark Mode" : "Switch to Light Mode"}
              title={resolvedTheme === "light" ? "Switch to Dark Mode" : "Switch to Light Mode"}
              className="p-2 rounded-xl bg-gray-55 dark:bg-neutral-900 hover:bg-gray-100 dark:hover:bg-neutral-800 text-neutral-500 dark:text-neutral-450 transition-all cursor-pointer"
            >
              {resolvedTheme === "light" ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>

          </div>
        </div>
      </nav>

      <main className="relative z-10 max-w-6xl mx-auto px-3.5 sm:px-4 pt-20 sm:pt-24 pb-28 md:pb-20">
        {(() => {
          const channel = normalizeNotificationReminders(
            settings.reminders
          ).deliveryChannel;
          const allowInApp = channel === "in-app" || channel === "both";
          const activeBanner =
            testReminderBanner ??
            (allowInApp && activeTab === "journal" ? dueReminders[0] ?? null : null);

          if (!activeBanner) return null;

          return (
            <div
              data-testid="active-reminder-banner"
              role="status"
              className="mb-5 px-4 py-3 rounded-2xl bg-white dark:bg-[#0E1017] border border-emerald-200/80 dark:border-emerald-800/60 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-left"
            >
              <div className="flex items-start sm:items-center gap-3 min-w-0">
                <span className="p-2 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 shrink-0">
                  <Bell className="w-4 h-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-neutral-900 dark:text-neutral-100">
                    {activeBanner.title}
                  </div>
                  <p className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate">
                    {activeBanner.body}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab("journal");
                    if (testReminderBanner) {
                      setTestReminderBanner(null);
                    }
                    window.setTimeout(() => {
                      const targetId =
                        activeBanner.kind === "journal"
                          ? "synthesizer-notes-textarea"
                          : "daily-mood-checkin-widget";
                      const el = document.getElementById(targetId);
                      if (el) {
                        el.scrollIntoView({
                          behavior: "smooth",
                          block: "center",
                        });
                        if (activeBanner.kind === "journal") {
                          el.focus();
                        }
                      }
                    }, 50);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  {activeBanner.kind === "mood"
                    ? "Open Check-In"
                    : "Write Reflection"}
                </button>
                <button
                  type="button"
                  data-testid="dismiss-reminder-banner-btn"
                  onClick={() => handleDismissReminder(activeBanner)}
                  aria-label="Dismiss reminder"
                  className="p-1.5 rounded-xl text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 hover:bg-gray-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          );
        })()}

        {activeTab === "journal" && (
          <>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 mb-6 items-stretch">
              <div id="daily-mood-checkin-widget" className="lg:col-span-7">
                <DailyMoodCheckInWidget
                  checkIns={moodCheckIns}
                  onRecordCheckIn={handleRecordMoodCheckIn}
                  onApplyMoodTagToDraft={handleToggleDraftTag}
                  draftMoodTags={draftMoodTags}
                />
              </div>
              <div className="lg:col-span-5">
                <DailyStreakCounterWidget
                  entries={entries}
                  dailyWellnessGoal={settings.dailyWellnessGoal}
                  activeDateKey={
                    sidebarDateRange.preset === "CUSTOM" &&
                    sidebarDateRange.startDate &&
                    sidebarDateRange.startDate === sidebarDateRange.endDate
                      ? sidebarDateRange.startDate
                      : null
                  }
                  onSelectDate={(dateKey) => {
                    const isSameDay =
                      sidebarDateRange.preset === "CUSTOM" &&
                      sidebarDateRange.startDate === dateKey &&
                      sidebarDateRange.endDate === dateKey;
                    setSidebarDateRange(
                      isSameDay
                        ? EMPTY_DATE_RANGE
                        : {
                            preset: "CUSTOM",
                            startDate: dateKey,
                            endDate: dateKey,
                          }
                    );
                  }}
                  onStartTodayEntry={() => {
                    const el = document.getElementById("synthesizer-notes-textarea");
                    if (el) {
                      el.scrollIntoView({ behavior: "smooth", block: "center" });
                      el.focus();
                    }
                  }}
                />
              </div>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            
            {/* Column Left: Visual Draft entry Form */}
            <div className="lg:col-span-7 space-y-6">
              
              {/* Category Selector */}
              <div className="bg-white dark:bg-[#0E1017] p-5 rounded-3xl border border-gray-100 dark:border-neutral-800/60 shadow-xs text-left">
                <h2 className="text-[10px] font-bold text-[#626C8D] dark:text-neutral-500 uppercase tracking-widest block mb-3.5">
                  Choose Journal Module
                </h2>
                
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {CATEGORIES.map(cat => {
                    const isSelected = selectedCategory === cat.id;
                    const Icon = cat.icon;
                    return (
                      <button
                        key={cat.id}
                        onClick={() => setSelectedCategory(cat.id)}
                        className={cn(
                          "flex items-center gap-2.5 p-3 rounded-2xl border text-left cursor-pointer transition-all",
                          isSelected
                            ? "bg-emerald-600 border-emerald-600 text-white shadow-md shadow-emerald-55/20"
                            : "bg-gray-50/50 dark:bg-neutral-900 border-gray-100 dark:border-neutral-850 hover:border-gray-250 text-neutral-600 dark:text-neutral-450"
                        )}
                      >
                        <span className={cn("p-2 rounded-xl block", isSelected ? "bg-white/15" : "bg-white dark:bg-[#07090D] border border-gray-100/60 dark:border-neutral-800 text-neutral-700 dark:text-neutral-200")}>
                          <Icon className="w-3.5 h-3.5" />
                        </span>
                        <div>
                          <div className={cn("text-xs font-bold", isSelected ? "text-white" : "text-neutral-800 dark:text-neutral-200")}>{cat.label}</div>
                          <span className="text-[8px] leading-none opacity-80 block max-w-[130px] line-clamp-1">{cat.desc}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Dynamic Form fields block */}
              <div className="bg-white dark:bg-[#0E1017] p-6 rounded-3xl border border-gray-100 dark:border-neutral-800/60 shadow-xs space-y-6">
                
                <div className="flex items-center gap-2 border-b border-gray-50 dark:border-neutral-850 pb-3 justify-between">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-emerald-500" />
                    <span className="text-xs font-bold text-neutral-880 dark:text-neutral-200 uppercase tracking-wider">
                      Structured Template Prompts
                    </span>
                  </div>
                  
                  <span className="text-[10px] bg-emerald-50 dark:bg-emerald-950/20 text-emerald-600 font-bold tracking-wide px-2.5 py-1 rounded-full uppercase">
                    Active: {activeTemplate?.name || "System Custom Matrix"}
                  </span>
                </div>

                <div className="space-y-4">
                  {/* Dynamic Fields */}
                  {activeTemplate ? (
                    <JournalFormContainer
                      activeTemplate={activeTemplate}
                      formData={formData}
                      onChangeFormData={handleFieldChange}
                    />
                  ) : (
                    <div className="p-8 text-neutral-400 italic text-center">
                      Loaded template deactivated in Template Studio. Reload or choose another module.
                    </div>
                  )}

                  {/* Shared Optional Written Narrative */}
                  <div className="space-y-1.5 text-left pt-3 border-t border-gray-50 dark:border-neutral-850">
                    <div className="flex items-center justify-between">
                      <label
                        htmlFor="synthesizer-notes-textarea"
                        className="text-xs font-bold text-neutral-700 dark:text-neutral-400 block"
                      >
                        Optional Synthesizer Notes & Additional Narrative
                      </label>
                      <span className="text-[10px] text-neutral-400 font-mono flex items-center gap-1">
                        <Mic className="w-3 h-3 text-emerald-500" />
                        <span>Voice dictation enabled</span>
                      </span>
                    </div>
                    <textarea
                      id="synthesizer-notes-textarea"
                      value={content}
                      onChange={(e) => setContent(e.target.value)}
                      placeholder="Add markdown style writing, underlying gut feelings, or extra details... (or speak using the floating mic button to dictate)"
                      className="w-full h-24 p-3.5 bg-gray-55 dark:bg-neutral-900 border border-transparent focus:border-emerald-500/30 font-serif text-xs rounded-xl"
                    />
                  </div>

                  {/* Mood Tag Suggestions & Custom Tag Builder in Save Flow */}
                  <div
                    data-testid="save-flow-mood-tags"
                    className="space-y-3 text-left pt-3 border-t border-gray-50 dark:border-neutral-850"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <Tag className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                        <span className="text-xs font-bold text-neutral-700 dark:text-neutral-300">
                          Mood Tags & Content Suggestions
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={handleSuggestTagsWithAi}
                        disabled={isSuggestingTags}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-medium bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800/60 hover:bg-emerald-100/70 dark:hover:bg-emerald-950/50 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
                        title="Extract custom mood tags from your current content using AI"
                      >
                        {isSuggestingTags ? (
                          <RefreshCw className="w-3 h-3 animate-spin" />
                        ) : (
                          <Sparkles className="w-3 h-3" />
                        )}
                        <span>{isSuggestingTags ? "Extracting..." : "Extract AI Tag Suggestions"}</span>
                      </button>
                    </div>

                    {/* Selected / Custom Draft Mood Tags */}
                    {draftMoodTags.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[10px] font-medium text-neutral-400 dark:text-neutral-500 mr-0.5">
                          Selected:
                        </span>
                        {draftMoodTags.map((tag) => (
                          <button
                            key={tag}
                            type="button"
                            onClick={() => handleToggleDraftTag(tag)}
                            title={`Remove ${tag}`}
                            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-mono bg-emerald-600 text-white font-medium hover:bg-emerald-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                          >
                            <span>{tag}</span>
                            <X className="w-2.5 h-2.5" />
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Auto-Extracted / Suggested Chips from Current Content */}
                    {suggestedDraftMoodTags.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[10px] font-medium text-neutral-400 dark:text-neutral-500 mr-0.5">
                          Suggested from content:
                        </span>
                        {suggestedDraftMoodTags.map((tag) => (
                          <button
                            key={tag}
                            type="button"
                            data-testid="suggested-draft-mood-tag"
                            onClick={() => handleToggleDraftTag(tag)}
                            title={`Add ${tag} to this entry`}
                            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-mono bg-gray-50 dark:bg-neutral-900 border border-dashed border-gray-300 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300 hover:border-emerald-400 dark:hover:border-emerald-600 hover:text-emerald-700 dark:hover:text-emerald-300 hover:bg-emerald-50/50 dark:hover:bg-emerald-950/30 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                          >
                            <Plus className="w-2.5 h-2.5 text-emerald-600 dark:text-emerald-400" />
                            <span>{tag}</span>
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Custom Tag Input */}
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={customTagInput}
                        onChange={(e) => setCustomTagInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            handleAddCustomDraftTag();
                          }
                        }}
                        placeholder="Add custom mood tag (e.g. #clarity, #energized)..."
                        aria-label="Add custom mood tag"
                        className="flex-1 h-8 px-3 bg-gray-55 dark:bg-neutral-900 border border-gray-200/70 dark:border-neutral-800 focus:border-emerald-500/40 focus:outline-none text-xs rounded-xl"
                      />
                      <button
                        type="button"
                        onClick={handleAddCustomDraftTag}
                        disabled={!customTagInput.trim()}
                        className="h-8 px-3 rounded-xl text-xs font-medium bg-gray-100 dark:bg-neutral-850 text-neutral-700 dark:text-neutral-200 hover:bg-emerald-600 hover:text-white disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      >
                        Add Tag
                      </button>
                    </div>
                  </div>

                  {validationError && (
                    <div className="bg-rose-50 dark:bg-rose-950/20 text-rose-600 dark:text-rose-400 p-3 rounded-2xl text-xs font-medium text-left">
                      {validationError}
                    </div>
                  )}

                  {/* Submission triggers */}
                  <button
                    onClick={handleSaveEntry}
                    disabled={isAnalyzing}
                    className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs uppercase tracking-wider transition-all cursor-pointer shadow-xs disabled:bg-neutral-300 dark:disabled:bg-neutral-800"
                  >
                    {isAnalyzing ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>Analyzing Content & Extracting Mood Tags...</span>
                      </>
                    ) : (
                      <>
                        <span>Save & Synergize Reflection Card</span>
                      </>
                    )}
                  </button>

                  {/* Post-Save Extracted Mood Tags Quick-Filter Banner */}
                  {lastSavedTagsFeedback && (
                    <div
                      data-testid="post-save-extracted-tags"
                      className="p-3.5 rounded-2xl bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-200/70 dark:border-emerald-800/50 text-left space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                          <Check className="w-3.5 h-3.5" />
                          <span>Saved with custom mood tags from content analysis</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setLastSavedTagsFeedback(null)}
                          aria-label="Dismiss saved mood tags summary"
                          className="p-1 rounded-lg text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {lastSavedTagsFeedback.moodTags.map((tag) => {
                          const isFiltered = sidebarSelectedTags.includes(normalizeTag(tag));
                          return (
                            <button
                              key={tag}
                              type="button"
                              onClick={() => handleQuickFilterByTag(tag)}
                              title={isFiltered ? `Remove ${tag} filter` : `Filter journal cards by ${tag}`}
                              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-mono border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                                isFiltered
                                  ? "bg-emerald-600 text-white border-emerald-600 font-semibold"
                                  : "bg-white dark:bg-[#0E1017] border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100/70 dark:hover:bg-emerald-950/50"
                              }`}
                            >
                              {isFiltered && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                              <span>{tag}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

              </div>

            </div>

            {/* Column Right: Searchable & Filterable Notebook Reflection Cards */}
            <ReflectionSidebar
              entries={entries}
              onDelete={handleDeleteEntry}
              onDuplicate={handleDuplicateEntry}
              onToggleFavorite={handleToggleFavorite}
              onToggleReadLater={handleToggleReadLater}
              onToggleReadStatus={handleToggleReadStatus}
              onSaveAudioNote={handleSaveAudioNote}
              onGenerateSummary={handleGenerateEntrySummary}
              selectedTags={sidebarSelectedTags}
              onSelectedTagsChange={setSidebarSelectedTags}
              dateRange={sidebarDateRange}
              onDateRangeChange={setSidebarDateRange}
              dailyWellnessGoal={settings.dailyWellnessGoal}
              dailyWellnessGoalFocus={settings.dailyWellnessGoalFocus}
              onUpdateDailyWellnessGoal={handleUpdateDailyWellnessGoal}
              readingSpeed={settings.readingSpeed}
              dailyReadingGoalMinutes={settings.dailyReadingGoalMinutes}
              onExportDesign={(entry) => setDesignExportEntry(entry)}
            />

            {/* Floating Action Button for Voice Dictation into Synthesizer Notes */}
            <VoiceDictationFab
              content={content}
              onChangeContent={setContent}
              targetElementId="synthesizer-notes-textarea"
              language={settings.voiceLanguage}
              autoScroll={settings.autoScrollOnDictate}
            />

          </div>
          </>
        )}

        {/* Analytics Dashboard Visualizers tab */}
        {activeTab === "dashboard" && (
          <DashboardAnalytics
            entries={entries}
            onGenerateWeeklyReview={handleGenerateWeeklyReview}
            isGeneratingWeekly={isGeneratingWeekly}
            weeklyReviewText={weeklyReviewText}
            dailyWellnessGoal={settings.dailyWellnessGoal}
            dailyWellnessGoalFocus={settings.dailyWellnessGoalFocus}
            dailyReadingGoalMinutes={settings.dailyReadingGoalMinutes}
            readingSpeed={settings.readingSpeed}
            onUpdateDailyWellnessGoal={handleUpdateDailyWellnessGoal}
          />
        )}

        {/* Template Studio customizations tab */}
        {activeTab === "studio" && (
          <TemplateStudio
            templates={templates}
            onUpdateTemplates={handleUpdateTemplates}
          />
        )}

        {/* Custom Typography & Creative Journal Export Studio */}
        {activeTab === "fonts" && (
          <FontStudioView
            entries={entries}
            state={fontStudioState}
            onUpdateState={handleUpdateFontStudioState}
            onOpenExportModal={(entry) => setDesignExportEntry(entry)}
            ownerUid={fontStudioUid}
            readingSpeed={settings.readingSpeed}
            initialSubTab={fontStudioInitialTab}
            cloudSyncStatus={fontStudioCloudStatus}
          />
        )}

        {/* Settings Hub: Systematic Configuration Center */}
        {activeTab === "settings" && (
          <SettingsHub
            settings={settings}
            onUpdateSetting={handleUpdateSetting}
            entries={entries}
            templates={templates}
            user={user}
            isSyncing={isSyncing}
            currentTheme={resolvedTheme}
            onToggleTheme={handleQuickToggleTheme}
            onImportEntries={handleImportEntries}
            onClearAllData={handleClearAllData}
            onSignIn={async () => { await signInWithGoogle(); }}
            onSignOut={signOutUser}
            hasCheckedInToday={hasCheckedInToday}
            hasJournaledToday={hasJournaledToday}
            onTriggerTestReminder={handleTriggerTestReminder}
            merchantConfig={merchantConfig}
            customerMembership={customerMembership}
            receipts={paymentReceipts}
            onSaveMerchantConfig={handleSaveMerchantConfig}
            onSaveCustomerMembership={handleSaveCustomerMembership}
            onSavePaymentReceipt={handleSavePaymentReceipt}
            requestedTab={settingsRequestedTab}
            onClearRequestedTab={() => setSettingsRequestedTab(null)}
          />
        )}
      </main>

      {/* Fixed Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        data-testid="mobile-bottom-nav"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#07090D]/95 backdrop-blur-md border-t border-gray-200/80 dark:border-neutral-800/90 px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] print:hidden"
      >
        <div className="grid grid-cols-5 gap-1 max-w-md mx-auto">
          {[
            { id: 'journal', label: 'Journal', icon: BookOpen },
            { id: 'dashboard', label: 'Dashboard', icon: Layout },
            { id: 'studio', label: 'Templates', icon: Settings },
            { id: 'fonts', label: 'Fonts', icon: Type },
            { id: 'settings', label: 'Settings', icon: SlidersHorizontal }
          ].map((item) => {
            const isActive = activeTab === item.id;
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={isActive ? "page" : undefined}
                data-testid={`mobile-nav-${item.id}`}
                onClick={() => setActiveTab(item.id as any)}
                className={cn(
                  "flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 rounded-xl text-[10px] font-bold transition-colors cursor-pointer",
                  isActive
                    ? "text-emerald-700 dark:text-emerald-400 bg-emerald-50/80 dark:bg-emerald-950/35"
                    : "text-neutral-500 dark:text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-200"
                )}
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="truncate max-w-full">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      <LocalArchivalModal
        isOpen={isArchivalModalOpen}
        onClose={() => setIsArchivalModalOpen(false)}
        entries={entries}
        onOpenAdvancedSettings={() => {
          setActiveTab("settings");
        }}
        onOpenPdfExport={() => setIsArchivalPdfModalOpen(true)}
      />

      <PdfExportModal
        isOpen={isArchivalPdfModalOpen}
        onClose={() => setIsArchivalPdfModalOpen(false)}
        entries={entries}
        readingSpeed={settings.readingSpeed}
        onOpenDesignStudio={(selected) => {
          setIsArchivalPdfModalOpen(false);
          const fallback = selected || entries[0];
          if (fallback) {
            setDesignExportEntry(fallback);
          } else {
            handleOpenFontStudio("design");
          }
        }}
      />

      <DesignExportModal
        isOpen={Boolean(designExportEntry)}
        onClose={() => setDesignExportEntry(null)}
        entry={designExportEntry}
        fontStudioState={fontStudioState}
        onUpdateFontStudioState={handleUpdateFontStudioState}
        onOpenFontStudio={handleOpenFontStudio}
        ownerUid={fontStudioUid}
        readingSpeed={settings.readingSpeed}
      />
    </div>
  );
}
