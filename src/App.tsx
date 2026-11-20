import { useState, useEffect, useMemo } from "react";
import {
  JournalCategory,
  JournalEntry,
  JournalTemplate,
  AppSettings,
  DEFAULT_APP_SETTINGS,
  DEFAULT_THEME_CONFIG,
} from "./types";
import { DEFAULT_TEMPLATES } from "./data/defaultTemplates";
import { analyzeJournalEntry, generateEntryTlDrSummary, generateLifeStory, generateWeeklyReviewAnalysis, suggestCustomMoodTags } from "./services/gemini";
import { normalizeTag } from "./entrySearch";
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
import VoiceDictationFab from "./components/VoiceDictationFab";
import BackgroundCanvas from "./components/BackgroundCanvas";
import SettingsHub from "./components/settings/SettingsHub";
import { cn, hasGeneratedSummary } from "./utils";
import { 
  auth, 
  ensureUserProfile,
  reconnectFirestoreNetwork,
  isCloudOfflineError,
  signInWithGoogle, 
  signOutUser, 
  subscribeUserEntries, 
  saveUserEntryToFirestore, 
  updateUserEntryFavoriteInFirestore,
  updateUserEntrySummaryInFirestore,
  deleteUserEntryFromFirestore, 
  subscribeUserTemplates, 
  saveUserTemplatesToFirestore 
} from "./services/firebase";
import { onAuthStateChanged, User } from "firebase/auth";
import { 
  Archive,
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
  Check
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
  const [activeTab, setActiveTab] = useState<'journal' | 'dashboard' | 'studio' | 'settings'>('journal');
  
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
    localStorage.removeItem("wellness_entries");
    localStorage.removeItem("journal_templates");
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
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [isArchivalModalOpen, setIsArchivalModalOpen] = useState(false);

  // Firebase Auth State
  const [user, setUser] = useState<User | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isCloudOffline, setIsCloudOffline] = useState(false);
  const [cloudRetryTick, setCloudRetryTick] = useState(0);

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

  // Sync with Firestore when authenticated user is present
  useEffect(() => {
    if (!user) return;

    let isCancelled = false;
    let unsubEntries: (() => void) | undefined;
    let unsubTemplates: (() => void) | undefined;
    let initialEntriesSynced = false;

    const startCloudSync = async () => {
      setIsSyncing(true);
      try {
        await reconnectFirestoreNetwork();
        // Ensure parent /users/{userId} Master Gate exists before subcollection reads/writes
        const profileStatus = await ensureUserProfile(user);
        if (isCancelled) return;

        if (profileStatus === "offline") {
          setIsCloudOffline(true);
          setIsSyncing(false);
          return;
        }

        setIsCloudOffline(false);

        unsubEntries = subscribeUserEntries(
          user.uid,
          async (cloudEntries) => {
            if (isCancelled) return;
            setIsCloudOffline(false);
            if (!initialEntriesSynced) {
              initialEntriesSynced = true;
              // If user wrote local entries prior to first sign-in and cloud is empty, back them up
              if (cloudEntries.length === 0) {
                const rawLocal = localStorage.getItem("wellness_entries");
                const localItems: JournalEntry[] = rawLocal ? JSON.parse(rawLocal) : [];
                if (localItems.length > 0) {
                  try {
                    for (const item of localItems) {
                      await saveUserEntryToFirestore(user.uid, item);
                    }
                    return;
                  } catch (seedErr) {
                    if (isCloudOfflineError(seedErr)) {
                      setIsCloudOffline(true);
                    } else {
                      console.error("Initial local-to-cloud backup failed:", seedErr);
                    }
                  }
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
          user.uid,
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
      if (unsubEntries) unsubEntries();
      if (unsubTemplates) unsubTemplates();
    };
  }, [user, cloudRetryTick]);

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
      <nav className="app-themed-nav fixed top-0 left-0 right-0 z-40 bg-white/80 dark:bg-[#07090D]/80 backdrop-blur-md border-b border-gray-100 dark:border-neutral-900 px-6 py-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          
          <div className="flex items-center gap-2.5">
            <span className="p-2 bg-emerald-600 rounded-xl text-white block">
              <BookOpen className="w-5 h-5" />
            </span>
            <div>
              <h1 className="text-sm font-bold tracking-tight font-sans text-neutral-800 dark:text-white">
                Synergistic Journaling System
              </h1>
              <span className="text-[10px] text-neutral-400 font-mono tracking-wider uppercase block">
                Subconscious Analysis Engine
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            
            {/* Nav switcher */}
            <div className="bg-gray-55 dark:bg-neutral-900 border border-gray-100 dark:border-neutral-850 p-1 rounded-2xl flex gap-1">
              {[
                { id: 'journal', label: 'Journal Workspace', icon: BookOpen },
                { id: 'dashboard', label: 'Bento Dashboard', icon: Layout },
                { id: 'studio', label: 'Template Studio', icon: Settings },
                { id: 'settings', label: 'Settings', icon: SlidersHorizontal }
              ].map(t => {
                const isActive = activeTab === t.id;
                const Icon = t.icon;
                return (
                  <button
                    key={t.id}
                    onClick={() => setActiveTab(t.id as any)}
                    className={cn(
                      "flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer",
                      isActive 
                        ? "bg-white dark:bg-[#121620] text-neutral-805 dark:text-neutral-100 shadow-xs border border-gray-100/30 dark:border-neutral-800" 
                        : "text-neutral-450 hover:text-neutral-800 dark:hover:text-neutral-250 hover:bg-neutral-100/50 dark:hover:bg-neutral-850"
                    )}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">{t.label}</span>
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
              onClick={() => setIsArchivalModalOpen(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 border border-emerald-200 dark:border-emerald-800/60 rounded-xl text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50/70 hover:bg-emerald-100/80 dark:bg-emerald-950/30 dark:hover:bg-emerald-950/60 transition-all cursor-pointer shadow-2xs shrink-0"
              title="Export all journal entries as a CSV or JSON file for local archival"
            >
              <Archive className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>Export</span>
            </button>

            <button 
              onClick={() => window.print()}
              className="p-2 border border-gray-100 dark:border-neutral-800 rounded-xl text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-250 bg-white dark:bg-[#0E1017]"
              title="Print Notebook Grid"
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

      <main className="relative z-10 max-w-6xl mx-auto px-4 pt-24 pb-20">
        {activeTab === "journal" && (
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
              onGenerateSummary={handleGenerateEntrySummary}
              selectedTags={sidebarSelectedTags}
              onSelectedTagsChange={setSidebarSelectedTags}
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
        )}

        {/* Analytics Dashboard Visualizers tab */}
        {activeTab === "dashboard" && (
          <DashboardAnalytics
            entries={entries}
            onGenerateWeeklyReview={handleGenerateWeeklyReview}
            isGeneratingWeekly={isGeneratingWeekly}
            weeklyReviewText={weeklyReviewText}
          />
        )}

        {/* Template Studio customizations tab */}
        {activeTab === "studio" && (
          <TemplateStudio
            templates={templates}
            onUpdateTemplates={handleUpdateTemplates}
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
          />
        )}
      </main>

      <LocalArchivalModal
        isOpen={isArchivalModalOpen}
        onClose={() => setIsArchivalModalOpen(false)}
        entries={entries}
        onOpenAdvancedSettings={() => {
          setActiveTab("settings");
        }}
      />
    </div>
  );
}
