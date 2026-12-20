import React, { useState, useMemo, useEffect } from "react";
import { User } from "firebase/auth";
import {
  AppSettings,
  CustomerMembership,
  JournalEntry,
  JournalTemplate,
  MerchantPaymentConfig,
  PaymentReceipt,
} from "../../types";
import AppearanceBackgroundSection from "./AppearanceBackgroundSection";
import JournalingPreferencesSection from "./JournalingPreferencesSection";
import AiIntelligenceSection from "./AiIntelligenceSection";
import DataArchivalSection from "./DataArchivalSection";
import AccountProfileSection from "./AccountProfileSection";
import RemindersNotificationsSection from "./RemindersNotificationsSection";
import MembershipBillingSection from "./MembershipBillingSection";
import { 
  Palette, 
  BookOpen, 
  Brain, 
  Bell,
  BadgeIndianRupee,
  HardDrive, 
  User as UserIcon, 
  Search, 
  SlidersHorizontal,
  CheckCircle2,
  Sparkles
} from "lucide-react";

export type SettingsTabId = "appearance" | "journaling" | "reminders" | "membership" | "ai" | "data" | "account";

interface SettingsHubProps {
  settings: AppSettings;
  onUpdateSetting: <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => void;
  entries: JournalEntry[];
  templates: JournalTemplate[];
  user: User | null;
  isSyncing: boolean;
  currentTheme: "light" | "dark";
  onToggleTheme: () => void;
  onImportEntries: (imported: JournalEntry[]) => void;
  onClearAllData: () => void;
  onSignIn: () => Promise<any>;
  onSignOut: () => Promise<void>;
  hasCheckedInToday?: boolean;
  hasJournaledToday?: boolean;
  onTriggerTestReminder?: (kind: "mood" | "journal") => void;
  merchantConfig: MerchantPaymentConfig;
  customerMembership: CustomerMembership;
  receipts: PaymentReceipt[];
  onSaveMerchantConfig: (config: MerchantPaymentConfig) => Promise<void> | void;
  onSaveCustomerMembership: (membership: CustomerMembership) => Promise<void> | void;
  onSavePaymentReceipt: (receipt: PaymentReceipt) => Promise<void> | void;
  requestedTab?: SettingsTabId | null;
  onClearRequestedTab?: () => void;
}

const SETTINGS_CATEGORIES: {
  id: SettingsTabId;
  label: string;
  desc: string;
  icon: any;
  keywords: string[];
}[] = [
  {
    id: "appearance",
    label: "Appearance & Themes",
    desc: "Custom colour themes, presets, typography, live preview, & background",
    icon: Palette,
    keywords: [
      "appearance",
      "theme",
      "themes",
      "color",
      "colour",
      "custom",
      "palette",
      "hex",
      "typography",
      "font",
      "poppins",
      "inter",
      "lora",
      "nunito",
      "merriweather",
      "lato",
      "background",
      "canvas",
      "dark",
      "light",
      "system",
      "preview",
    ],
  },
  {
    id: "journaling",
    label: "Journaling & Editor",
    desc: "Default modules, reading speed pace, auto-save cadence, & voice dictation",
    icon: BookOpen,
    keywords: [
      "editor",
      "autosave",
      "dictation",
      "voice",
      "microphone",
      "speech",
      "module",
      "draft",
      "notes",
      "reading",
      "reading speed",
      "reading time",
      "reading goal",
      "daily reading goal",
      "goal",
      "speed",
      "pace",
      "wpm",
      "slow",
      "average",
      "fast",
    ],
  },
  {
    id: "reminders",
    label: "Reminders & Notifications",
    desc: "Daily mood check-in times, reflection habit alerts, & quiet hours",
    icon: Bell,
    keywords: [
      "notification",
      "notifications",
      "reminder",
      "reminders",
      "schedule",
      "alert",
      "alerts",
      "mood check-in",
      "habit",
      "streak",
      "quiet hours",
      "browser notification",
      "daily reminder",
      "time",
    ],
  },
  {
    id: "membership",
    label: "Membership & Billing",
    desc: "Plus ₹9/month customer subscription plan & owner payment setup",
    icon: BadgeIndianRupee,
    keywords: [
      "membership",
      "subscription",
      "plan",
      "billing",
      "payment",
      "upi",
      "rupee",
      "10",
      "inr",
      "pricing",
      "payout",
      "razorpay",
      "checkout",
    ],
  },
  {
    id: "ai",
    label: "AI Intelligence & Triggers",
    desc: "Subconscious synthesis depth, mood tagging, & review cadence",
    icon: Brain,
    keywords: ["ai", "gemini", "synthesis", "psychological", "jungian", "sentiment", "polarity", "mood", "weekly review"],
  },
  {
    id: "data",
    label: "Data Vault & Archival",
    desc: "Storage telemetry, JSON/CSV exports, backup restore, & reset",
    icon: HardDrive,
    keywords: ["data", "export", "import", "backup", "csv", "json", "storage", "bytes", "reset", "clear"],
  },
  {
    id: "account",
    label: "Account & Cloud Sync",
    desc: "Profile identity, Google cloud synchronization, & privacy shield",
    icon: UserIcon,
    keywords: ["account", "profile", "google", "cloud", "sync", "firestore", "privacy", "blur", "sign in", "sign out"],
  },
];

export default function SettingsHub({
  settings,
  onUpdateSetting,
  entries,
  templates,
  user,
  isSyncing,
  currentTheme,
  onToggleTheme,
  onImportEntries,
  onClearAllData,
  onSignIn,
  onSignOut,
  hasCheckedInToday = false,
  hasJournaledToday = false,
  onTriggerTestReminder,
  merchantConfig,
  customerMembership,
  receipts,
  onSaveMerchantConfig,
  onSaveCustomerMembership,
  onSavePaymentReceipt,
  requestedTab,
  onClearRequestedTab,
}: SettingsHubProps) {
  const [activeTab, setActiveTab] = useState<SettingsTabId>(
    requestedTab || "appearance"
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [saveIndicator, setSaveIndicator] = useState(false);

  useEffect(() => {
    if (requestedTab) {
      setActiveTab(requestedTab);
      onClearRequestedTab?.();
    }
  }, [requestedTab, onClearRequestedTab]);

  // Wrapper for updating settings with subtle real-time confirmation
  const handleSettingChange = <K extends keyof AppSettings>(
    key: K,
    value: AppSettings[K]
  ) => {
    onUpdateSetting(key, value);
    setSaveIndicator(true);
    setTimeout(() => setSaveIndicator(false), 1800);
  };

  // Filter categories based on search input
  const filteredCategories = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return SETTINGS_CATEGORIES;
    return SETTINGS_CATEGORIES.filter(
      (cat) =>
        cat.label.toLowerCase().includes(q) ||
        cat.desc.toLowerCase().includes(q) ||
        cat.keywords.some((k) => k.includes(q))
    );
  }, [searchQuery]);

  const effectiveTab =
    filteredCategories.length > 0 &&
    !filteredCategories.some((cat) => cat.id === activeTab)
      ? filteredCategories[0].id
      : activeTab;

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* 1. Header Bar with Search & Live Save Feedback */}
      <div className="bg-white/80 dark:bg-[#0E1017]/80 backdrop-blur-md p-6 rounded-3xl border border-gray-150 dark:border-neutral-800/60 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4 text-left">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-2 bg-emerald-600 rounded-xl text-white block">
              <SlidersHorizontal className="w-4 h-4" />
            </span>
            <div>
              <h2 className="text-base font-bold font-sans text-neutral-900 dark:text-neutral-100">
                System Preferences & Workspace Settings
              </h2>
              <span className="text-[11px] text-neutral-400 font-mono tracking-wider block">
                Customizable background engine, journaling preferences, AI synthesis, and privacy controls
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 w-full md:w-auto">
          {/* Search Input */}
          <div className="relative flex-1 md:w-64">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search settings..."
              className="w-full pl-9 pr-3 py-1.5 bg-gray-50 dark:bg-neutral-900 border border-gray-200 dark:border-neutral-800 rounded-xl text-xs text-neutral-800 dark:text-neutral-100 placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
            />
          </div>

          {/* Instant Save Indicator */}
          <div
            className={`flex items-center gap-1.5 px-3 py-1 rounded-xl text-[11px] font-mono transition-opacity duration-300 shrink-0 ${
              saveIndicator
                ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 opacity-100 border border-emerald-500/20"
                : "opacity-0"
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Saved</span>
          </div>
        </div>
      </div>

      {/* 2. Systematic Two-Column Layout (Sidebar Navigation + Active Content Viewport) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Sidebar: Settings Navigation Menu */}
        <div className="lg:col-span-4 space-y-2">
          <div className="bg-white dark:bg-[#0E1017] p-2.5 rounded-3xl border border-gray-150 dark:border-neutral-800/60 shadow-xs space-y-1 text-left">
            <div className="px-3 py-2 text-[10px] font-bold uppercase tracking-widest text-neutral-400 dark:text-neutral-500">
              Settings Sections
            </div>

            {filteredCategories.map((cat) => {
              const isSelected = effectiveTab === cat.id;
              const Icon = cat.icon;

              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setActiveTab(cat.id)}
                  className={`w-full flex items-start gap-3 p-3 rounded-2xl text-left transition-all cursor-pointer ${
                    isSelected
                      ? "bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-500/30 shadow-2xs"
                      : "hover:bg-gray-50 dark:hover:bg-neutral-900 border border-transparent"
                  }`}
                >
                  <span
                    className={`p-2 rounded-xl shrink-0 mt-0.5 transition-colors ${
                      isSelected
                        ? "bg-emerald-500 text-white shadow-xs"
                        : "bg-gray-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400"
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </span>

                  <div className="flex-1 min-w-0">
                    <div
                      className={`text-xs font-bold leading-tight ${
                        isSelected
                          ? "text-emerald-900 dark:text-emerald-200"
                          : "text-neutral-800 dark:text-neutral-200"
                      }`}
                    >
                      {cat.label}
                    </div>
                    <p className="text-[10px] text-neutral-400 dark:text-neutral-500 line-clamp-1 mt-0.5">
                      {cat.desc}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Quick Info Card */}
          <div className="bg-emerald-500/5 dark:bg-emerald-950/20 border border-emerald-500/20 p-4 rounded-3xl text-left space-y-1.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-800 dark:text-emerald-300">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Background Canvas Active</span>
            </div>
            <p className="text-[10px] text-neutral-500 dark:text-neutral-400 leading-relaxed">
              Your selected background ambiance ({settings.backgroundAmbiance}) renders continuously behind all components, including the Journal Workspace and Bento Dashboard.
            </p>
          </div>
        </div>

        {/* Right Main Content: Active Settings Viewport */}
        <div className="lg:col-span-8">
          {effectiveTab === "appearance" && (
            <AppearanceBackgroundSection
              settings={settings}
              onUpdateSetting={handleSettingChange}
              currentTheme={currentTheme}
              onToggleTheme={onToggleTheme}
            />
          )}

          {effectiveTab === "journaling" && (
            <JournalingPreferencesSection
              settings={settings}
              onUpdateSetting={handleSettingChange}
            />
          )}

          {effectiveTab === "reminders" && (
            <RemindersNotificationsSection
              settings={settings}
              onUpdateSetting={handleSettingChange}
              hasCheckedInToday={hasCheckedInToday}
              hasJournaledToday={hasJournaledToday}
              onTriggerTestReminder={onTriggerTestReminder}
            />
          )}

          {effectiveTab === "membership" && (
            <MembershipBillingSection
              user={user}
              merchantConfig={merchantConfig}
              customerMembership={customerMembership}
              receipts={receipts}
              onSaveMerchantConfig={onSaveMerchantConfig}
              onSaveCustomerMembership={onSaveCustomerMembership}
              onSavePaymentReceipt={onSavePaymentReceipt}
              onSignIn={onSignIn}
            />
          )}

          {effectiveTab === "ai" && (
            <AiIntelligenceSection
              settings={settings}
              onUpdateSetting={handleSettingChange}
            />
          )}

          {effectiveTab === "data" && (
            <DataArchivalSection
              entries={entries}
              templates={templates}
              onImportEntries={onImportEntries}
              onClearAllData={onClearAllData}
            />
          )}

          {effectiveTab === "account" && (
            <AccountProfileSection
              user={user}
              isSyncing={isSyncing}
              settings={settings}
              onUpdateSetting={handleSettingChange}
              onSignIn={onSignIn}
              onSignOut={onSignOut}
              merchantConfig={merchantConfig}
              customerMembership={customerMembership}
              onOpenMembershipTab={() => setActiveTab("membership")}
            />
          )}
        </div>
      </div>
    </div>
  );
}
