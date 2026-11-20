import React, { useState, useRef } from "react";
import { JournalEntry, JournalTemplate } from "../../types";
import { downloadAllJournalCsv, downloadJournalJson } from "../../csvExport";
import { HardDrive, Download, Upload, Trash2, CheckCircle2, AlertTriangle, FileJson, FileSpreadsheet } from "lucide-react";

interface DataArchivalSectionProps {
  entries: JournalEntry[];
  templates: JournalTemplate[];
  onImportEntries: (imported: JournalEntry[]) => void;
  onClearAllData: () => void;
}

export default function DataArchivalSection({
  entries,
  templates,
  onImportEntries,
  onClearAllData,
}: DataArchivalSectionProps) {
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isConfirmingClear, setIsConfirmingClear] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Compute estimated storage usage in KB
  const estimatedStorageBytes = React.useMemo(() => {
    try {
      const eStr = JSON.stringify(entries);
      const tStr = JSON.stringify(templates);
      return Math.round((eStr.length + tStr.length) / 1024);
    } catch {
      return 12;
    }
  }, [entries, templates]);

  const handleExportJson = () => {
    const { exportedCount, filename } = downloadJournalJson(entries, {
      scope: "complete",
      selectedCategories: ["Dream", "Gratitude", "SWOT", "Calling", "Decision", "Habit"],
      dateRangePreset: "all",
    });
    setFeedback(`JSON Archive saved: ${exportedCount} entries exported to ${filename}`);
    setTimeout(() => setFeedback(null), 4000);
  };

  const handleExportCsv = () => {
    const { exportedCount, filename } = downloadAllJournalCsv(entries);
    setFeedback(`CSV Ledger saved: ${exportedCount} entries exported to ${filename}`);
    setTimeout(() => setFeedback(null), 4000);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const text = event.target?.result as string;
        const parsed = JSON.parse(text);

        // Validate structure: must be an array of entries or an object containing an entries array
        let list: JournalEntry[] = [];
        if (Array.isArray(parsed)) {
          list = parsed;
        } else if (parsed && Array.isArray(parsed.entries)) {
          list = parsed.entries;
        } else {
          throw new Error("Invalid file format. Expected a JSON file with journal entries.");
        }

        // Validate minimal entry attributes
        const validEntries = list.filter((item) => item && typeof item.category === "string");
        if (validEntries.length === 0) {
          throw new Error("No valid journal entries found in the file.");
        }

        onImportEntries(validEntries);
        setFeedback(`Successfully restored ${validEntries.length} entries from backup!`);
        setTimeout(() => setFeedback(null), 4500);
      } catch (err: any) {
        setFeedback(`Import failed: ${err?.message || "Invalid JSON file"}`);
        setTimeout(() => setFeedback(null), 4500);
      }
    };
    reader.readAsText(file);
    // Reset file input
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  return (
    <div className="space-y-8 text-left">
      {/* Toast Feedback */}
      {feedback && (
        <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold text-emerald-800 dark:text-emerald-300 flex items-center gap-2 animate-in fade-in duration-200">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-500" />
          <span>{feedback}</span>
        </div>
      )}

      {/* 1. Storage Health Monitor */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <HardDrive className="w-4 h-4 text-emerald-500" />
          <h3 className="text-sm font-bold text-neutral-900 dark:text-neutral-100 uppercase tracking-wider">
            Storage & Local Data Vault
          </h3>
        </div>
        <p className="text-xs text-neutral-500 dark:text-neutral-400">
          Review storage telemetry, generate local archives, or restore previous backups.
        </p>

        {/* 3 Metric Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
          <div className="bg-white dark:bg-[#0E1017] p-4 rounded-2xl border border-gray-150 dark:border-neutral-800/60 shadow-xs">
            <span className="text-[10px] uppercase font-bold tracking-widest text-neutral-400 block">
              Journal Entries
            </span>
            <div className="text-2xl font-bold font-mono text-neutral-900 dark:text-neutral-100 mt-1">
              {entries.length}
            </div>
            <span className="text-[10px] text-neutral-400 mt-0.5 block">
              Logged reflection records
            </span>
          </div>

          <div className="bg-white dark:bg-[#0E1017] p-4 rounded-2xl border border-gray-150 dark:border-neutral-800/60 shadow-xs">
            <span className="text-[10px] uppercase font-bold tracking-widest text-neutral-400 block">
              Active Templates
            </span>
            <div className="text-2xl font-bold font-mono text-neutral-900 dark:text-neutral-100 mt-1">
              {templates.length}
            </div>
            <span className="text-[10px] text-neutral-400 mt-0.5 block">
              Customized prompts & matrices
            </span>
          </div>

          <div className="bg-white dark:bg-[#0E1017] p-4 rounded-2xl border border-gray-150 dark:border-neutral-800/60 shadow-xs">
            <span className="text-[10px] uppercase font-bold tracking-widest text-neutral-400 block">
              Estimated Footprint
            </span>
            <div className="text-2xl font-bold font-mono text-neutral-900 dark:text-neutral-100 mt-1">
              {estimatedStorageBytes} <span className="text-xs text-neutral-400 font-sans">KB</span>
            </div>
            <span className="text-[10px] text-neutral-400 mt-0.5 block">
              In-browser local storage buffer
            </span>
          </div>
        </div>
      </div>

      {/* 2. Instant Export & Backup Hub */}
      <div className="bg-white dark:bg-[#0E1017] p-5 rounded-3xl border border-gray-100 dark:border-neutral-800/60 shadow-xs space-y-4">
        <div className="flex items-center gap-2 pb-2 border-b border-gray-50 dark:border-neutral-850">
          <Download className="w-4 h-4 text-emerald-500" />
          <h4 className="text-xs font-bold text-neutral-800 dark:text-neutral-200 uppercase tracking-wider">
            One-Click Data Archival
          </h4>
        </div>

        <p className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed">
          Export your entire journal repository at any time. Files download directly to your browser without transmitting through third-party servers.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <button
            type="button"
            onClick={handleExportJson}
            className="flex items-center gap-3 p-3.5 rounded-2xl border border-gray-200 dark:border-neutral-800 hover:border-emerald-500/60 bg-gray-50/60 dark:bg-neutral-900 transition-all cursor-pointer group text-left"
          >
            <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 group-hover:bg-emerald-500 group-hover:text-white transition-colors">
              <FileJson className="w-5 h-5" />
            </div>
            <div>
              <span className="text-xs font-bold text-neutral-800 dark:text-neutral-100 block">
                Complete JSON Archive (.json)
              </span>
              <span className="text-[10px] text-neutral-400 block mt-0.5">
                Full-fidelity backup including all nested details, SWOT matrices, & radar indexes.
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            className="flex items-center gap-3 p-3.5 rounded-2xl border border-gray-200 dark:border-neutral-800 hover:border-emerald-500/60 bg-gray-50/60 dark:bg-neutral-900 transition-all cursor-pointer group text-left"
          >
            <div className="p-2.5 rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400 group-hover:bg-purple-500 group-hover:text-white transition-colors">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <span className="text-xs font-bold text-neutral-800 dark:text-neutral-100 block">
                Spreadsheet CSV Ledger (.csv)
              </span>
              <span className="text-[10px] text-neutral-400 block mt-0.5">
                Tabular format for Excel, Google Sheets, Notion, or personal data science workflows.
              </span>
            </div>
          </button>
        </div>
      </div>

      {/* 3. Restore Backup (.json) */}
      <div className="bg-white dark:bg-[#0E1017] p-5 rounded-3xl border border-gray-100 dark:border-neutral-800/60 shadow-xs space-y-4">
        <div className="flex items-center gap-2 pb-2 border-b border-gray-50 dark:border-neutral-850">
          <Upload className="w-4 h-4 text-emerald-500" />
          <h4 className="text-xs font-bold text-neutral-800 dark:text-neutral-200 uppercase tracking-wider">
            Restore Backup from JSON
          </h4>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-200 block">
              Import Journal Backup File
            </span>
            <span className="text-[10px] text-neutral-400 mt-0.5 block max-w-md">
              Safely integrates previous backups into your current workspace. Existing entries are preserved without duplicates.
            </span>
          </div>

          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json"
              onChange={handleFileUpload}
              className="hidden"
              id="settings-backup-upload"
            />
            <label
              htmlFor="settings-backup-upload"
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-gray-100 dark:bg-neutral-800 hover:bg-gray-200 dark:hover:bg-neutral-700 text-neutral-700 dark:text-neutral-200 text-xs font-bold transition-all cursor-pointer shadow-2xs whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Select Backup (.json)</span>
            </label>
          </div>
        </div>
      </div>

      {/* 4. Danger Zone: Reset & Clear Vault */}
      <div className="p-5 rounded-3xl border border-rose-200/80 dark:border-rose-950 bg-rose-50/30 dark:bg-rose-950/10 space-y-3">
        <div className="flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400" />
          <h4 className="text-xs font-bold text-rose-700 dark:text-rose-300 uppercase tracking-wider">
            Danger Zone
          </h4>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="text-xs font-bold text-neutral-900 dark:text-neutral-100 block">
              Clear All Entries & Reset Cache
            </span>
            <span className="text-[10px] text-neutral-500 dark:text-neutral-400 mt-0.5 block">
              Deletes all local entries and resets templates to initial defaults. This action cannot be undone.
            </span>
          </div>

          {!isConfirmingClear ? (
            <button
              type="button"
              onClick={() => setIsConfirmingClear(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-rose-300 dark:border-rose-800 bg-white dark:bg-[#0E1017] text-rose-600 dark:text-rose-400 hover:bg-rose-50 text-xs font-bold transition-colors cursor-pointer shrink-0"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Reset Data</span>
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onClearAllData();
                  setIsConfirmingClear(false);
                  setFeedback("All journal data and templates have been reset.");
                  setTimeout(() => setFeedback(null), 4000);
                }}
                className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-colors cursor-pointer shadow-xs"
              >
                Yes, Permanently Clear
              </button>
              <button
                type="button"
                onClick={() => setIsConfirmingClear(false)}
                className="px-3 py-1.5 rounded-xl border border-gray-300 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300 text-xs font-bold transition-colors cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
