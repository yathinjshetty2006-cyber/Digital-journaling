import React from "react";
import { User } from "firebase/auth";
import { AppSettings, CustomerMembership, MerchantPaymentConfig } from "../../types";
import { User as UserIcon, Cloud, LogIn, LogOut, EyeOff, BadgeIndianRupee, ArrowRight } from "lucide-react";

interface AccountProfileSectionProps {
  user: User | null;
  isSyncing: boolean;
  settings: AppSettings;
  onUpdateSetting: <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => void;
  onSignIn: () => Promise<any>;
  onSignOut: () => Promise<void>;
  merchantConfig?: MerchantPaymentConfig;
  customerMembership?: CustomerMembership;
  onOpenMembershipTab?: () => void;
}

export default function AccountProfileSection({
  user,
  isSyncing,
  settings,
  onUpdateSetting,
  onSignIn,
  onSignOut,
  merchantConfig,
  customerMembership,
  onOpenMembershipTab,
}: AccountProfileSectionProps) {
  const isPlusActive =
    customerMembership?.planId === "plus_monthly" &&
    (customerMembership.status === "active" ||
      customerMembership.status === "pending_verification");

  return (
    <div className="space-y-8 text-left">
      {/* 1. Account Profile Card */}
      <div className="bg-white dark:bg-[#0E1017] p-6 rounded-3xl border border-gray-150 dark:border-neutral-800/60 shadow-xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-gray-100 dark:border-neutral-850">
          <div className="flex items-center gap-3.5">
            {user?.photoURL ? (
              <img
                src={user.photoURL}
                alt={user.displayName || "User"}
                className="w-12 h-12 rounded-2xl border-2 border-emerald-500/40 object-cover shadow-xs"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className="w-12 h-12 rounded-2xl bg-emerald-600 text-white flex items-center justify-center font-bold text-lg shadow-xs">
                {user?.email?.[0].toUpperCase() || "U"}
              </div>
            )}

            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-neutral-900 dark:text-neutral-100">
                  {user ? user.displayName || user.email?.split("@")[0] : "Local Guest Workspace"}
                </h3>
                <span
                  className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full border ${
                    user
                      ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
                      : "bg-gray-100 dark:bg-neutral-800 text-neutral-500 border-gray-200 dark:border-neutral-700"
                  }`}
                >
                  {user ? "Cloud Synchronized" : "Local Vault Only"}
                </span>
              </div>
              <p className="text-xs text-neutral-400 mt-0.5">
                {user?.email || "Sign in with Google to enable cross-device cloud synchronization."}
              </p>
            </div>
          </div>

          <div>
            {user ? (
              <button
                type="button"
                onClick={onSignOut}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-gray-200 dark:border-neutral-800 hover:border-rose-300 dark:hover:border-rose-900 hover:text-rose-600 dark:hover:text-rose-400 text-neutral-600 dark:text-neutral-300 text-xs font-bold transition-all cursor-pointer shadow-2xs"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onSignIn}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-all cursor-pointer shadow-xs"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Sign In with Google</span>
              </button>
            )}
          </div>
        </div>

        {/* Sync Status strip */}
        <div className="flex items-center justify-between text-xs text-neutral-500 dark:text-neutral-400 pt-1">
          <div className="flex items-center gap-2">
            <Cloud className={`w-4 h-4 ${isSyncing ? "text-amber-500 animate-spin" : "text-emerald-500"}`} />
            <span>
              {isSyncing ? "Synchronizing records with Firestore..." : "Cloud records up to date"}
            </span>
          </div>

          {user && (
            <span className="font-mono text-[11px] text-neutral-400">
              UID: {user.uid.slice(0, 8)}...
            </span>
          )}
        </div>
      </div>

      {/* 2. Customer Subscription & Owner Payment Summary */}
      <div className="bg-white dark:bg-[#0E1017] p-5 rounded-3xl border border-gray-100 dark:border-neutral-800/60 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <BadgeIndianRupee className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <h4 className="text-xs font-bold text-neutral-800 dark:text-neutral-200 uppercase tracking-wider">
              Customer Membership · ₹9 / Month
            </h4>
            <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5">
              {isPlusActive
                ? `Current plan: ${customerMembership?.planName} (${customerMembership?.status === "active" ? "Active" : "Pending verification"})`
                : "Plus Monthly unlocks unlimited AI synthesis, custom PDF exports, and cloud sync for ₹9/month."}
              {merchantConfig && !merchantConfig.isConfigured
                ? " · Owner payment details not yet added."
                : ""}
            </p>
          </div>
        </div>

        {onOpenMembershipTab && (
          <button
            type="button"
            onClick={onOpenMembershipTab}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <span>Manage Membership</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* 3. Privacy Mode (Public Coworking / Screen Share Shield) */}
      <div className="bg-white dark:bg-[#0E1017] p-5 rounded-3xl border border-gray-100 dark:border-neutral-800/60 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <EyeOff className="w-4 h-4 text-emerald-500" />
              <h4 className="text-xs font-bold text-neutral-800 dark:text-neutral-200 uppercase tracking-wider">
                Public Coworking Privacy Shield
              </h4>
            </div>
            <p className="text-[10px] text-neutral-400 max-w-lg">
              When enabled, personal narrative text inside reflection cards and notes is softly blurred until hovered. Prevents shoulder surfing and preserves confidentiality in coffee shops or screen shares.
            </p>
          </div>

          <button
            type="button"
            onClick={() => onUpdateSetting("privacyMode", !settings.privacyMode)}
            className={`w-11 h-6 rounded-full transition-colors p-1 cursor-pointer relative shrink-0 ${
              settings.privacyMode
                ? "bg-emerald-600"
                : "bg-neutral-300 dark:bg-neutral-700"
            }`}
          >
            <div
              className={`w-4 h-4 rounded-full bg-white transition-transform ${
                settings.privacyMode ? "translate-x-5" : "translate-x-0"
              }`}
            />
          </button>
        </div>
      </div>
    </div>
  );
}
