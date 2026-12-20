import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  Check,
  Cloud,
  CloudOff,
  Download,
  ExternalLink,
  Filter,
  Image as ImageIcon,
  Layers,
  Palette,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Type,
  Upload,
} from "lucide-react";
import type { JournalEntry, ReadingSpeed } from "../../types";
import {
  BUILT_IN_DESIGN_PRESETS,
  CustomFontRecord,
  DesignMarginKind,
  DesignPageFormat,
  DesignSpacingKind,
  DividerStyleKind,
  FontEmbeddingFilter,
  FontSourceKind,
  FontStudioState,
  ImagePositionKind,
  MAX_DESIGN_IMAGE_BYTES,
  MAX_FONTS_PER_USER,
  PageLayoutKind,
  PaperTextureKind,
  SYSTEM_FONT_OPTIONS,
  TYPOGRAPHY_ROLES,
  TypographyPreset,
  TypographyRoleKey,
  applyPresetToFontStudioState,
  arrayBufferToBase64,
  buildCustomFontCssFamilyName,
  cloneRoles,
  deleteUserFontBinary,
  filterFontsByEmbeddingStatus,
  getFontLicensingStatus,
  getSamplePreviewEntry,
  parseFontOs2FsType,
  registerFontFaceInBrowser,
  sanitizeSafeImageDataUrl,
  storeUserFontBinary,
  validateFontFileHeader,
} from "../../fontStudio";
import {
  DesignExportFormat,
  exportDesignedJournalDocument,
} from "../../designExport";
import { cn } from "../../utils";
import DesignedPagePreview from "./DesignedPagePreview";

export type FontStudioSubTab = "library" | "typography" | "design" | "canva";

interface FontStudioViewProps {
  entries: JournalEntry[];
  state: FontStudioState;
  onUpdateState: (next: FontStudioState) => void;
  onOpenExportModal: (entry: JournalEntry) => void;
  ownerUid?: string | null;
  readingSpeed?: ReadingSpeed;
  initialSubTab?: FontStudioSubTab;
  cloudSyncStatus?: "synced" | "syncing" | "local";
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function FontStudioView({
  entries,
  state,
  onUpdateState,
  onOpenExportModal,
  ownerUid,
  readingSpeed = "average",
  initialSubTab = "library",
  cloudSyncStatus = "local",
}: FontStudioViewProps) {
  const [subTab, setSubTab] = useState<FontStudioSubTab>(initialSubTab);

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);
  const [selectedEntryId, setSelectedEntryId] = useState<string>(entries[0]?.id || "");
  const [uploadSource, setUploadSource] = useState<FontSourceKind>("upload");
  const [licenseNote, setLicenseNote] = useState("Personal journal use");
  const [allowPdfEmbed, setAllowPdfEmbed] = useState(true);
  const [uploadStatus, setUploadStatus] = useState<{
    kind: "success" | "error";
    message: string;
  } | null>(null);
  const [isUploadingFont, setIsUploadingFont] = useState(false);
  const [embeddingFilter, setEmbeddingFilter] = useState<FontEmbeddingFilter>("all");

  const [newPresetName, setNewPresetName] = useState("");
  const [newPresetDesc, setNewPresetDesc] = useState("");
  const [presetMessage, setPresetMessage] = useState<string | null>(null);

  const [canvaExportStatus, setCanvaExportStatus] = useState<{
    message: string;
    warnings: string[];
  } | null>(null);
  const [isCanvaExporting, setIsCanvaExporting] = useState(false);

  const fontFileInputRef = useRef<HTMLInputElement>(null);
  const digihandInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);

  const previewEntry = useMemo(() => {
    const matched = entries.find((e) => e.id === selectedEntryId);
    return matched || getSamplePreviewEntry(entries);
  }, [entries, selectedEntryId]);

  const fontStatusCounts = useMemo(() => {
    const counts = { all: state.fonts.length, "full-embed": 0, "web-only": 0, restricted: 0 };
    for (const font of state.fonts) {
      counts[getFontLicensingStatus(font).status] += 1;
    }
    return counts;
  }, [state.fonts]);

  const filteredFonts = useMemo(
    () => filterFontsByEmbeddingStatus(state.fonts, embeddingFilter),
    [state.fonts, embeddingFilter]
  );

  const allFontOptions = useMemo(() => {
    const custom = state.fonts.map((f) => ({
      id: f.id,
      label: `${f.displayName} (${f.source === "digihand" ? "Digihand" : f.format.toUpperCase()})`,
      cssFamily: f.cssFamily,
      isCustom: true,
    }));
    const builtin = SYSTEM_FONT_OPTIONS.map((b) => ({
      id: b.id,
      label: b.label,
      cssFamily: b.cssFamily,
      isCustom: false,
    }));
    return { custom, builtin };
  }, [state.fonts]);

  const allPresets = useMemo(
    () => [...BUILT_IN_DESIGN_PRESETS, ...state.savedPresets],
    [state.savedPresets]
  );

  const handleFontFileSelected = async (
    file: File | undefined,
    sourceKind: FontSourceKind
  ) => {
    if (!file) return;
    setUploadStatus(null);

    if (state.fonts.length >= MAX_FONTS_PER_USER) {
      setUploadStatus({
        kind: "error",
        message: `Font library limit reached (${MAX_FONTS_PER_USER} custom fonts). Remove an unused font first.`,
      });
      return;
    }

    setIsUploadingFont(true);
    try {
      const buffer = await file.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      const validation = validateFontFileHeader(
        file.name,
        bytes,
        file.size
      );
      if (!validation.valid || !validation.format || !validation.mimeType) {
        setUploadStatus({
          kind: "error",
          message: validation.error || "Invalid font file.",
        });
        return;
      }

      const os2Info = parseFontOs2FsType(bytes, validation.format);
      const effectiveAllowEmbed =
        os2Info.kind === "restricted" ? false : allowPdfEmbed;

      const id = `font_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const baseName = file.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim();
      const displayName = (baseName || "Custom Font").slice(0, 48);
      const cssFamily = buildCustomFontCssFamilyName(displayName, id);
      const uid = ownerUid || "local";

      const base64 = arrayBufferToBase64(buffer);
      const dataUrl = `data:${validation.mimeType};base64,${base64}`;

      const record: CustomFontRecord = {
        id,
        ownerUid: uid,
        displayName,
        cssFamily,
        format: validation.format,
        mimeType: validation.mimeType,
        sizeBytes: file.size,
        source: sourceKind,
        licenseNote: licenseNote.trim().slice(0, 200) || "Personal journal use",
        allowPdfEmbed: effectiveAllowEmbed,
        ...(os2Info.code !== null ? { fsTypeCode: os2Info.code } : {}),
        fsTypeKind: os2Info.kind,
        uploadedAt: new Date().toISOString(),
      };

      await storeUserFontBinary(uid, id, dataUrl);
      await registerFontFaceInBrowser(record, dataUrl);

      onUpdateState({
        ...state,
        fonts: [record, ...state.fonts],
      });

      const restrictedWarning =
        os2Info.kind === "restricted"
          ? " Detected OS/2 fsType Restricted License — embedding disabled automatically."
          : os2Info.code !== null
            ? ` Detected ${os2Info.label}.`
            : "";

      setUploadStatus({
        kind: "success",
        message: `Added "${displayName}" (${validation.format.toUpperCase()}) to your private font library.${restrictedWarning}${validation.format !== "ttf" ? " HTML/SVG/PNG keep full font fidelity; direct PDF embedding supports TTF." : ""}`,
      });
    } catch {
      setUploadStatus({
        kind: "error",
        message: "Could not read or load this font file. Please try another file.",
      });
    } finally {
      setIsUploadingFont(false);
    }
  };

  const handleDeleteFont = async (font: CustomFontRecord) => {
    await deleteUserFontBinary(ownerUid || "local", font.id);
    const fallbackFamily = SYSTEM_FONT_OPTIONS[0].cssFamily;
    const nextRoles = cloneRoles(state.roles);
    for (const r of TYPOGRAPHY_ROLES) {
      if (nextRoles[r.key].fontFamily === font.cssFamily) {
        nextRoles[r.key].fontFamily = fallbackFamily;
      }
    }
    onUpdateState({
      ...state,
      fonts: state.fonts.filter((f) => f.id !== font.id),
      defaultFontFamily:
        state.defaultFontFamily === font.cssFamily
          ? fallbackFamily
          : state.defaultFontFamily,
      roles: nextRoles,
    });
  };

  const handleToggleEmbedPermission = (fontId: string) => {
    onUpdateState({
      ...state,
      fonts: state.fonts.map((f) =>
        f.id === fontId ? { ...f, allowPdfEmbed: !f.allowPdfEmbed } : f
      ),
    });
  };

  const handleRoleUpdate = (
    roleKey: TypographyRoleKey,
    patch: Partial<FontStudioState["roles"][TypographyRoleKey]>
  ) => {
    onUpdateState({
      ...state,
      roles: {
        ...state.roles,
        [roleKey]: {
          ...state.roles[roleKey],
          ...patch,
        },
      },
    });
  };

  const handleSaveCustomPreset = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = newPresetName.trim();
    if (!trimmedName) return;

    const { presetId: _p, insertedImage: _i, ...designWithoutMeta } = state.design;
    const preset: TypographyPreset = {
      id: `custom_${Date.now()}`,
      name: trimmedName.slice(0, 60),
      description:
        newPresetDesc.trim().slice(0, 140) || "Saved personal typography & layout preset.",
      isBuiltIn: false,
      roles: cloneRoles(state.roles),
      design: designWithoutMeta,
    };

    onUpdateState({
      ...state,
      activePresetId: preset.id,
      savedPresets: [preset, ...state.savedPresets].slice(0, 24),
    });
    setNewPresetName("");
    setNewPresetDesc("");
    setPresetMessage(`Saved "${preset.name}".`);
    window.setTimeout(() => setPresetMessage(null), 2600);
  };

  const handleDeleteCustomPreset = (presetId: string) => {
    onUpdateState({
      ...state,
      activePresetId:
        state.activePresetId === presetId
          ? BUILT_IN_DESIGN_PRESETS[0].id
          : state.activePresetId,
      savedPresets: state.savedPresets.filter((p) => p.id !== presetId),
    });
  };

  const handleImageUpload = (file: File | undefined) => {
    if (!file) return;
    if (file.size > MAX_DESIGN_IMAGE_BYTES) {
      setUploadStatus({
        kind: "error",
        message: "Design image must be 2 MB or smaller.",
      });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const safe = sanitizeSafeImageDataUrl(reader.result);
      if (!safe) {
        setUploadStatus({
          kind: "error",
          message: "Unsupported image format. Please use PNG, JPG, WebP, or GIF.",
        });
        return;
      }
      onUpdateState({
        ...state,
        design: {
          ...state.design,
          insertedImage: {
            dataUrl: safe,
            alt: file.name.replace(/\.[^.]+$/, "").slice(0, 80) || "Journal image",
            caption: state.design.insertedImage?.caption || "",
            position: state.design.insertedImage?.position || "top",
            widthPercent: state.design.insertedImage?.widthPercent || 100,
          },
        },
      });
    };
    reader.readAsDataURL(file);
  };

  const handleCanvaDownload = async (format: DesignExportFormat) => {
    setIsCanvaExporting(true);
    setCanvaExportStatus(null);
    try {
      const result = await exportDesignedJournalDocument(format, {
        entry: previewEntry,
        state,
        ownerUid,
        readingSpeed,
      });
      setCanvaExportStatus({
        message: `Downloaded ${result.filename}. Ready to import into Canva.`,
        warnings: result.warnings,
      });
    } catch (err) {
      setCanvaExportStatus({
        message: err instanceof Error ? err.message : "Export failed.",
        warnings: [],
      });
    } finally {
      setIsCanvaExporting(false);
    }
  };

  const subTabs: Array<{ id: FontStudioSubTab; label: string; icon: React.FC<{ className?: string }> }> = [
    { id: "library", label: "Font Library", icon: Type },
    { id: "typography", label: "Typography Roles", icon: Layers },
    { id: "design", label: "Design Editor", icon: Palette },
    { id: "canva", label: "Canva Integration", icon: ExternalLink },
  ];

  return (
    <section className="space-y-6 pb-12" data-testid="font-studio-view">
      {/* Studio Header */}
      <div className="rounded-2xl border border-gray-200/80 dark:border-neutral-800 bg-white dark:bg-[#0D1117] p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <Type className="w-5 h-5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            <h2 className="text-lg sm:text-xl font-bold tracking-tight text-neutral-900 dark:text-white">
              Font Studio &amp; Creative Export
            </h2>
            <span
              data-testid="font-studio-sync-status"
              data-preserve-sentiment="true"
              className={cn(
                "inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-mono font-semibold whitespace-nowrap shrink-0",
                cloudSyncStatus === "synced"
                  ? "border-emerald-200 dark:border-emerald-800/80 bg-emerald-50/80 dark:bg-emerald-950/35 text-emerald-700 dark:text-emerald-300"
                  : cloudSyncStatus === "syncing"
                    ? "border-amber-200 dark:border-amber-800/80 bg-amber-50/80 dark:bg-amber-950/35 text-amber-800 dark:text-amber-300"
                    : "border-gray-200 dark:border-neutral-700 bg-gray-50 dark:bg-neutral-900 text-neutral-600 dark:text-neutral-400"
              )}
              title="Presets & typography roles sync to Firestore. Uploaded font binaries remain privately in this browser."
            >
              {cloudSyncStatus === "synced" || cloudSyncStatus === "syncing" ? (
                <Cloud className="w-3 h-3 shrink-0" aria-hidden="true" />
              ) : (
                <CloudOff className="w-3 h-3 shrink-0" aria-hidden="true" />
              )}
              <span>
                {cloudSyncStatus === "synced"
                  ? "Presets Synced"
                  : cloudSyncStatus === "syncing"
                    ? "Syncing Presets…"
                    : "Local Only"}
              </span>
            </span>
          </div>
          <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-400 max-w-2xl">
            Upload private custom or Digihand fonts, style every typographic role, design printable journal pages, and export to PDF, PNG, SVG, HTML, or Canva.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {entries.length > 0 && (
            <select
              aria-label="Select journal entry to preview"
              value={previewEntry.id}
              onChange={(e) => setSelectedEntryId(e.target.value)}
              className="h-9 px-3 rounded-xl border border-gray-200 dark:border-neutral-700 bg-gray-50 dark:bg-neutral-900 text-xs font-medium text-neutral-800 dark:text-neutral-100 max-w-[230px]"
            >
              {entries.slice(0, 40).map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.category} — {new Date(entry.timestamp).toLocaleDateString()}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={() => onOpenExportModal(previewEntry)}
            className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Export Design</span>
          </button>
        </div>
      </div>

      {/* Sub-navigation */}
      <div
        role="tablist"
        aria-label="Font Studio sections"
        className="flex flex-wrap gap-1.5 p-1.5 rounded-2xl border border-gray-200/80 dark:border-neutral-800 bg-gray-50 dark:bg-neutral-900/70 w-fit"
      >
        {subTabs.map((t) => {
          const Icon = t.icon;
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              role="tab"
              aria-selected={active}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={cn(
                "inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0",
                active
                  ? "bg-white dark:bg-[#161B22] text-neutral-900 dark:text-white border border-gray-200/80 dark:border-neutral-700 shadow-xs"
                  : "text-neutral-500 dark:text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-100"
              )}
            >
              <Icon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: FONT LIBRARY */}
      {subTab === "library" && (
        <div className="grid grid-cols-1 xl:grid-cols-[1.05fr_0.95fr] gap-5">
          <div className="space-y-5 min-w-0">
            {/* Upload & Digihand Import Card */}
            <div className="rounded-2xl border border-gray-200/80 dark:border-neutral-800 bg-white dark:bg-[#0D1117] p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-neutral-900 dark:text-white">
                    Upload Custom Font or Import Digihand
                  </h3>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                    Supports TTF, OTF, WOFF, and WOFF2 up to 5 MB. Files stay privately in your browser storage scoped to your account.
                  </p>
                </div>
                <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label
                    htmlFor="font-license-note"
                    className="text-[11px] font-semibold text-neutral-600 dark:text-neutral-400 block"
                  >
                    License / Source Note
                  </label>
                  <input
                    id="font-license-note"
                    type="text"
                    value={licenseNote}
                    onChange={(e) => setLicenseNote(e.target.value)}
                    placeholder="e.g. SIL OFL, Personal Digihand export"
                    className="w-full h-9 px-3 rounded-lg border border-gray-200 dark:border-neutral-700 bg-gray-50 dark:bg-neutral-900 text-xs text-neutral-800 dark:text-neutral-100"
                  />
                </div>
                <label className="flex items-start gap-2.5 pt-5 text-xs text-neutral-700 dark:text-neutral-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allowPdfEmbed}
                    onChange={(e) => setAllowPdfEmbed(e.target.checked)}
                    className="mt-0.5 accent-emerald-600"
                  />
                  <span>
                    License permits embedding in exported PDF/HTML/SVG files
                  </span>
                </label>
              </div>

              <div className="flex flex-wrap gap-2.5">
                <input
                  ref={fontFileInputRef}
                  type="file"
                  accept=".ttf,.otf,.woff,.woff2"
                  className="hidden"
                  onChange={(e) => {
                    void handleFontFileSelected(e.target.files?.[0], uploadSource);
                    e.target.value = "";
                  }}
                />
                <input
                  ref={digihandInputRef}
                  type="file"
                  accept=".ttf,.otf,.woff,.woff2"
                  className="hidden"
                  onChange={(e) => {
                    void handleFontFileSelected(e.target.files?.[0], "digihand");
                    e.target.value = "";
                  }}
                />

                <button
                  type="button"
                  disabled={isUploadingFont}
                  onClick={() => {
                    setUploadSource("upload");
                    fontFileInputRef.current?.click();
                  }}
                  className="inline-flex items-center gap-2 h-9 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{isUploadingFont ? "Validating…" : "Upload Font File"}</span>
                </button>

                <button
                  type="button"
                  disabled={isUploadingFont}
                  onClick={() => digihandInputRef.current?.click()}
                  className="inline-flex items-center gap-2 h-9 px-4 rounded-xl border border-indigo-300 dark:border-indigo-800 bg-indigo-50/70 dark:bg-indigo-950/30 hover:bg-indigo-100/70 dark:hover:bg-indigo-900/40 text-indigo-800 dark:text-indigo-200 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Import Digihand Font</span>
                </button>
              </div>

              <p className="text-[11px] text-neutral-500 dark:text-neutral-400 leading-relaxed">
                <strong>Digihand compatibility:</strong> Export your handwriting from Digihand as a <code>.ttf</code> or <code>.otf</code> font file and import it above. TTF exports support direct PDF font embedding; OTF, WOFF, and WOFF2 render faithfully in live previews, HTML, SVG, and PNG exports.
              </p>

              {uploadStatus && (
                <div
                  role={uploadStatus.kind === "error" ? "alert" : "status"}
                  className={cn(
                    "rounded-xl border px-3 py-2.5 text-xs flex items-start gap-2",
                    uploadStatus.kind === "success"
                      ? "border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-200"
                      : "border-rose-200 dark:border-rose-800 bg-rose-50/70 dark:bg-rose-950/30 text-rose-800 dark:text-rose-200"
                  )}
                >
                  {uploadStatus.kind === "success" ? (
                    <Check className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  )}
                  <span>{uploadStatus.message}</span>
                </div>
              )}
            </div>

            {/* Installed Fonts List */}
            <div className="rounded-2xl border border-gray-200/80 dark:border-neutral-800 bg-white dark:bg-[#0D1117] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5">
                  <h3 className="text-sm font-bold text-neutral-900 dark:text-white">
                    Your Font Library
                  </h3>
                  <span className="text-[11px] font-mono tabular-nums text-neutral-500 dark:text-neutral-400">
                    {state.fonts.length} / {MAX_FONTS_PER_USER} custom
                  </span>
                </div>

                {state.fonts.length > 0 && (
                  <div className="flex items-center gap-1.5">
                    <Filter
                      className="w-3.5 h-3.5 text-neutral-400 dark:text-neutral-500 shrink-0"
                      aria-hidden="true"
                    />
                    <select
                      id="font-embedding-filter"
                      data-testid="font-embedding-filter"
                      aria-label="Filter uploaded fonts by embedding restriction status"
                      value={embeddingFilter}
                      onChange={(e) =>
                        setEmbeddingFilter(e.target.value as FontEmbeddingFilter)
                      }
                      className="h-8 px-2.5 rounded-lg border border-gray-200 dark:border-neutral-700 bg-gray-50 dark:bg-neutral-900 text-[11px] font-semibold text-neutral-700 dark:text-neutral-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 cursor-pointer"
                    >
                      <option value="all">
                        All Statuses ({fontStatusCounts.all})
                      </option>
                      <option value="full-embed">
                        Installable · Embed Permitted ({fontStatusCounts["full-embed"]})
                      </option>
                      <option value="web-only">
                        Editable · PDF Fallback ({fontStatusCounts["web-only"]})
                      </option>
                      <option value="restricted">
                        Restricted · Preview Only ({fontStatusCounts.restricted})
                      </option>
                    </select>
                  </div>
                )}
              </div>

              {state.fonts.length === 0 ? (
                <div className="rounded-xl border border-dashed border-gray-300 dark:border-neutral-700 p-5 text-center space-y-1">
                  <p className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                    No custom fonts uploaded yet
                  </p>
                  <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                    Built-in editorial fonts are ready to use below, or upload your own TTF/OTF/WOFF/WOFF2 files.
                  </p>
                </div>
              ) : filteredFonts.length === 0 ? (
                <div
                  data-testid="font-library-filter-empty"
                  className="rounded-xl border border-dashed border-gray-300 dark:border-neutral-700 p-5 text-center space-y-2.5"
                >
                  <p className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                    No uploaded fonts match this embedding status
                  </p>
                  <button
                    type="button"
                    onClick={() => setEmbeddingFilter("all")}
                    className="inline-flex items-center h-7 px-3 rounded-lg border border-gray-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-[11px] font-semibold text-neutral-700 dark:text-neutral-200 hover:bg-gray-50 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
                  >
                    Show All Fonts
                  </button>
                </div>
              ) : (
                <div className="divide-y divide-gray-100 dark:divide-neutral-800">
                  {filteredFonts.map((font) => {
                    const isDefault = state.defaultFontFamily === font.cssFamily;
                    const licensing = getFontLicensingStatus(font);
                    return (
                      <div
                        key={font.id}
                        data-testid={`font-library-item-${font.id}`}
                        className="py-3.5 space-y-2.5"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="min-w-0 space-y-1.5">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span
                                className="text-base font-semibold text-neutral-900 dark:text-white truncate"
                                style={{ fontFamily: `"${font.cssFamily}", Georgia, serif` }}
                              >
                                {font.displayName}
                              </span>
                              <span
                                data-preserve-sentiment="true"
                                data-testid={`font-license-badge-${font.id}`}
                                className={cn(
                                  "inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-semibold tracking-tight whitespace-nowrap shrink-0",
                                  licensing.status === "full-embed" &&
                                    "border-emerald-200 dark:border-emerald-800/80 bg-emerald-50/80 dark:bg-emerald-950/35 text-emerald-700 dark:text-emerald-300",
                                  licensing.status === "web-only" &&
                                    "border-amber-200 dark:border-amber-800/80 bg-amber-50/80 dark:bg-amber-950/35 text-amber-800 dark:text-amber-300",
                                  licensing.status === "restricted" &&
                                    "border-rose-200 dark:border-rose-800/80 bg-rose-50/80 dark:bg-rose-950/35 text-rose-700 dark:text-rose-300"
                                )}
                              >
                                {licensing.status === "full-embed" ? (
                                  <ShieldCheck className="w-3 h-3 shrink-0" aria-hidden="true" />
                                ) : licensing.status === "web-only" ? (
                                  <AlertTriangle className="w-3 h-3 shrink-0" aria-hidden="true" />
                                ) : (
                                  <ShieldAlert className="w-3 h-3 shrink-0" aria-hidden="true" />
                                )}
                                <span>{licensing.badgeLabel}</span>
                              </span>
                              <span className="text-[10px] font-mono tabular-nums uppercase text-neutral-500 dark:text-neutral-400">
                                {font.format} · {formatBytes(font.sizeBytes)} · {font.source}
                                {typeof font.fsTypeCode === "number"
                                  ? ` · OS/2 fsType 0x${font.fsTypeCode.toString(16).padStart(4, "0")}`
                                  : ""}
                              </span>
                            </div>
                            <p className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate">
                              License: {font.licenseNote}
                            </p>
                          </div>

                          <div className="flex items-center gap-2 shrink-0 flex-wrap">
                            <button
                              type="button"
                              onClick={() => handleToggleEmbedPermission(font.id)}
                              className={cn(
                                "h-7 px-2.5 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0",
                                font.allowPdfEmbed
                                  ? "border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300"
                                  : "border-rose-200 dark:border-rose-800 bg-rose-50/70 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300"
                              )}
                            >
                              {font.allowPdfEmbed ? "Embed Allowed" : "Preview Only"}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateState({
                                  ...state,
                                  defaultFontFamily: font.cssFamily,
                                  roles: {
                                    ...state.roles,
                                    paragraph: {
                                      ...state.roles.paragraph,
                                      fontFamily: font.cssFamily,
                                    },
                                  },
                                })
                              }
                              className={cn(
                                "h-7 px-2.5 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0",
                                isDefault
                                  ? "border-neutral-900 dark:border-white bg-neutral-900 dark:bg-white text-white dark:text-neutral-900"
                                  : "border-gray-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 hover:bg-gray-50 dark:hover:bg-neutral-800"
                              )}
                            >
                              {isDefault ? "Default Font" : "Set Default"}
                            </button>
                            <button
                              type="button"
                              aria-label={`Remove ${font.displayName}`}
                              onClick={() => void handleDeleteFont(font)}
                              className="p-1.5 rounded-lg border border-gray-200 dark:border-neutral-700 text-neutral-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer shrink-0"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>

                        {licensing.warningText && (
                          <div
                            role="status"
                            data-preserve-sentiment="true"
                            data-testid={`font-embed-warning-${font.id}`}
                            className={cn(
                              "flex items-start gap-2 rounded-lg border px-2.5 py-2 text-[11px] leading-snug",
                              licensing.status === "restricted"
                                ? "border-rose-200/80 dark:border-rose-900/70 bg-rose-50/60 dark:bg-rose-950/25 text-rose-800 dark:text-rose-200"
                                : "border-amber-200/80 dark:border-amber-900/70 bg-amber-50/60 dark:bg-amber-950/25 text-amber-900 dark:text-amber-200"
                            )}
                          >
                            {licensing.status === "restricted" ? (
                              <ShieldAlert className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                            ) : (
                              <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                            )}
                            <span>{licensing.warningText}</span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Built-in system fonts quick default selector */}
              <div className="pt-3 border-t border-gray-100 dark:border-neutral-800 space-y-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 block">
                  Built-In Journal Fonts
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {SYSTEM_FONT_OPTIONS.map((font) => {
                    const isDefault = state.defaultFontFamily === font.cssFamily;
                    return (
                      <button
                        key={font.id}
                        type="button"
                        onClick={() =>
                          onUpdateState({
                            ...state,
                            defaultFontFamily: font.cssFamily,
                            roles: {
                              ...state.roles,
                              paragraph: {
                                ...state.roles.paragraph,
                                fontFamily: font.cssFamily,
                              },
                            },
                          })
                        }
                        className={cn(
                          "text-left p-3 rounded-xl border transition-colors cursor-pointer flex items-center justify-between gap-2",
                          isDefault
                            ? "border-emerald-500 bg-emerald-50/60 dark:bg-emerald-950/25"
                            : "border-gray-200 dark:border-neutral-800 hover:border-gray-300 dark:hover:border-neutral-700"
                        )}
                      >
                        <div className="min-w-0">
                          <div
                            className="text-sm font-semibold text-neutral-900 dark:text-white truncate"
                            style={{ fontFamily: font.cssFamily }}
                          >
                            {font.label.split(" (")[0]}
                          </div>
                          <div className="text-[10px] text-neutral-500 dark:text-neutral-400 uppercase font-mono">
                            {font.category}
                          </div>
                        </div>
                        {isDefault && (
                          <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Right: Live Journal Content Preview */}
          <div className="space-y-3 min-w-0">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                Preview With Your Journal Content
              </h3>
              <span className="text-[11px] text-neutral-500 dark:text-neutral-400">
                {previewEntry.category}
              </span>
            </div>
            <div className="rounded-2xl border border-gray-200/80 dark:border-neutral-800 bg-gray-100/70 dark:bg-neutral-900/60 p-4">
              <DesignedPagePreview
                entry={previewEntry}
                state={state}
                readingSpeed={readingSpeed}
              />
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: TYPOGRAPHY ROLES & PRESETS */}
      {subTab === "typography" && (
        <div className="grid grid-cols-1 xl:grid-cols-[1.08fr_0.92fr] gap-5">
          <div className="space-y-5 min-w-0">
            <div className="rounded-2xl border border-gray-200/80 dark:border-neutral-800 bg-white dark:bg-[#0D1117] p-5 space-y-4">
              <h3 className="text-sm font-bold text-neutral-900 dark:text-white">
                Role-Based Typography Controls
              </h3>
              <div className="space-y-4">
                {TYPOGRAPHY_ROLES.map((role) => {
                  const cfg = state.roles[role.key];
                  return (
                    <div
                      key={role.key}
                      className="rounded-xl border border-gray-100 dark:border-neutral-800 bg-gray-50/70 dark:bg-neutral-900/50 p-3.5 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="text-xs font-bold text-neutral-900 dark:text-white">
                            {role.label}
                          </div>
                          <div className="text-[11px] text-neutral-500 dark:text-neutral-400">
                            {role.description}
                          </div>
                        </div>
                        <select
                          aria-label={`Font family for ${role.label}`}
                          value={cfg.fontFamily}
                          onChange={(e) =>
                            handleRoleUpdate(role.key, { fontFamily: e.target.value })
                          }
                          className="h-8 px-2.5 rounded-lg border border-gray-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs text-neutral-800 dark:text-neutral-100 max-w-[210px]"
                        >
                          {allFontOptions.custom.length > 0 && (
                            <optgroup label="My Uploaded Fonts">
                              {allFontOptions.custom.map((opt) => (
                                <option key={opt.id} value={opt.cssFamily}>
                                  {opt.label}
                                </option>
                              ))}
                            </optgroup>
                          )}
                          <optgroup label="Built-In Fonts">
                            {allFontOptions.builtin.map((opt) => (
                              <option key={opt.id} value={opt.cssFamily}>
                                {opt.label}
                              </option>
                            ))}
                          </optgroup>
                        </select>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-[11px]">
                        <label className="space-y-1">
                          <span className="text-neutral-500 dark:text-neutral-400 flex justify-between font-mono tabular-nums">
                            <span>Size</span>
                            <span>{cfg.fontSizePx}px</span>
                          </span>
                          <input
                            type="range"
                            min={9}
                            max={42}
                            value={cfg.fontSizePx}
                            onChange={(e) =>
                              handleRoleUpdate(role.key, {
                                fontSizePx: Number(e.target.value),
                              })
                            }
                            className="w-full accent-emerald-600"
                          />
                        </label>

                        <label className="space-y-1">
                          <span className="text-neutral-500 dark:text-neutral-400 block">
                            Weight
                          </span>
                          <select
                            value={cfg.fontWeight}
                            onChange={(e) =>
                              handleRoleUpdate(role.key, {
                                fontWeight: Number(e.target.value) as 400 | 500 | 600 | 700,
                              })
                            }
                            className="w-full h-7 px-2 rounded-md border border-gray-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs text-neutral-800 dark:text-neutral-100"
                          >
                            <option value={400}>Regular 400</option>
                            <option value={500}>Medium 500</option>
                            <option value={600}>Semibold 600</option>
                            <option value={700}>Bold 700</option>
                          </select>
                        </label>

                        <label className="space-y-1">
                          <span className="text-neutral-500 dark:text-neutral-400 flex justify-between font-mono tabular-nums">
                            <span>Line</span>
                            <span>{cfg.lineHeight}</span>
                          </span>
                          <input
                            type="range"
                            min={1.0}
                            max={2.4}
                            step={0.05}
                            value={cfg.lineHeight}
                            onChange={(e) =>
                              handleRoleUpdate(role.key, {
                                lineHeight: Number(e.target.value),
                              })
                            }
                            className="w-full accent-emerald-600"
                          />
                        </label>

                        <label className="space-y-1">
                          <span className="text-neutral-500 dark:text-neutral-400 flex justify-between font-mono tabular-nums">
                            <span>Track</span>
                            <span>{cfg.letterSpacingEm}em</span>
                          </span>
                          <input
                            type="range"
                            min={-0.06}
                            max={0.18}
                            step={0.01}
                            value={cfg.letterSpacingEm}
                            onChange={(e) =>
                              handleRoleUpdate(role.key, {
                                letterSpacingEm: Number(e.target.value),
                              })
                            }
                            className="w-full accent-emerald-600"
                          />
                        </label>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Save Personal Typography Preset */}
            <form
              onSubmit={handleSaveCustomPreset}
              className="rounded-2xl border border-gray-200/80 dark:border-neutral-800 bg-white dark:bg-[#0D1117] p-5 space-y-3"
            >
              <h3 className="text-sm font-bold text-neutral-900 dark:text-white">
                Save Personal Typography &amp; Design Preset
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  value={newPresetName}
                  onChange={(e) => setNewPresetName(e.target.value)}
                  placeholder="Preset name (e.g. Sunday Letters)"
                  required
                  className="h-9 px-3 rounded-lg border border-gray-200 dark:border-neutral-700 bg-gray-50 dark:bg-neutral-900 text-xs text-neutral-800 dark:text-neutral-100"
                />
                <input
                  type="text"
                  value={newPresetDesc}
                  onChange={(e) => setNewPresetDesc(e.target.value)}
                  placeholder="Short description (optional)"
                  className="h-9 px-3 rounded-lg border border-gray-200 dark:border-neutral-700 bg-gray-50 dark:bg-neutral-900 text-xs text-neutral-800 dark:text-neutral-100"
                />
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-xs font-bold cursor-pointer hover:opacity-90 whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Save Preset</span>
                </button>
                {presetMessage && (
                  <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                    {presetMessage}
                  </span>
                )}
              </div>
            </form>
          </div>

          {/* Live preview */}
          <div className="space-y-3 min-w-0">
            <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
              Live Typography Preview
            </h3>
            <div className="rounded-2xl border border-gray-200/80 dark:border-neutral-800 bg-gray-100/70 dark:bg-neutral-900/60 p-4 sticky top-24">
              <DesignedPagePreview
                entry={previewEntry}
                state={state}
                readingSpeed={readingSpeed}
              />
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: DESIGN EDITOR & TEMPLATES */}
      {subTab === "design" && (
        <div className="grid grid-cols-1 xl:grid-cols-[1.06fr_0.94fr] gap-5">
          <div className="space-y-5 min-w-0">
            {/* 8 Built-in + Custom Templates */}
            <div className="rounded-2xl border border-gray-200/80 dark:border-neutral-800 bg-white dark:bg-[#0D1117] p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-neutral-900 dark:text-white">
                  Journal Design Presets
                </h3>
                <span className="text-[11px] font-mono tabular-nums text-neutral-500 dark:text-neutral-400">
                  {allPresets.length} templates
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {allPresets.map((preset) => {
                  const active = state.activePresetId === preset.id;
                  return (
                    <div
                      key={preset.id}
                      className={cn(
                        "rounded-xl border p-3 transition-colors flex flex-col justify-between gap-2",
                        active
                          ? "border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/25"
                          : "border-gray-200 dark:border-neutral-800 bg-gray-50/40 dark:bg-neutral-900/40"
                      )}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateState(applyPresetToFontStudioState(state, preset))
                        }
                        className="text-left cursor-pointer space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-neutral-900 dark:text-white">
                            {preset.name}
                          </span>
                          <span
                            className="w-4 h-4 rounded-full border border-black/10 shrink-0"
                            style={{ backgroundColor: preset.design.accentColor }}
                            aria-hidden="true"
                          />
                        </div>
                        <p className="text-[11px] text-neutral-500 dark:text-neutral-400 leading-snug">
                          {preset.description}
                        </p>
                      </button>
                      {!preset.isBuiltIn && (
                        <button
                          type="button"
                          onClick={() => handleDeleteCustomPreset(preset.id)}
                          className="self-end text-[11px] text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Layout, Page, Colors & Textures */}
            <div className="rounded-2xl border border-gray-200/80 dark:border-neutral-800 bg-white dark:bg-[#0D1117] p-5 space-y-4">
              <h3 className="text-sm font-bold text-neutral-900 dark:text-white">
                Page Layout &amp; Aesthetic Controls
              </h3>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                <label className="space-y-1">
                  <span className="text-[11px] font-semibold text-neutral-500 dark:text-neutral-400 block">
                    Layout
                  </span>
                  <select
                    value={state.design.layout}
                    onChange={(e) =>
                      onUpdateState({
                        ...state,
                        design: {
                          ...state.design,
                          layout: e.target.value as PageLayoutKind,
                        },
                      })
                    }
                    className="w-full h-9 px-2.5 rounded-lg border border-gray-200 dark:border-neutral-700 bg-gray-50 dark:bg-neutral-900 text-neutral-800 dark:text-neutral-100"
                  >
                    <option value="editorial">Editorial</option>
                    <option value="minimal">Minimal</option>
                    <option value="two-column">Two Column</option>
                    <option value="letterhead">Letterhead</option>
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="text-[11px] font-semibold text-neutral-500 dark:text-neutral-400 block">
                    Paper Size
                  </span>
                  <select
                    value={state.design.pageFormat}
                    onChange={(e) =>
                      onUpdateState({
                        ...state,
                        design: {
                          ...state.design,
                          pageFormat: e.target.value as DesignPageFormat,
                        },
                      })
                    }
                    className="w-full h-9 px-2.5 rounded-lg border border-gray-200 dark:border-neutral-700 bg-gray-50 dark:bg-neutral-900 text-neutral-800 dark:text-neutral-100"
                  >
                    <option value="a4">A4</option>
                    <option value="letter">US Letter</option>
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="text-[11px] font-semibold text-neutral-500 dark:text-neutral-400 block">
                    Margins
                  </span>
                  <select
                    value={state.design.margin}
                    onChange={(e) =>
                      onUpdateState({
                        ...state,
                        design: {
                          ...state.design,
                          margin: e.target.value as DesignMarginKind,
                        },
                      })
                    }
                    className="w-full h-9 px-2.5 rounded-lg border border-gray-200 dark:border-neutral-700 bg-gray-50 dark:bg-neutral-900 text-neutral-800 dark:text-neutral-100"
                  >
                    <option value="narrow">Narrow</option>
                    <option value="standard">Standard</option>
                    <option value="wide">Wide</option>
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="text-[11px] font-semibold text-neutral-500 dark:text-neutral-400 block">
                    Spacing
                  </span>
                  <select
                    value={state.design.spacing}
                    onChange={(e) =>
                      onUpdateState({
                        ...state,
                        design: {
                          ...state.design,
                          spacing: e.target.value as DesignSpacingKind,
                        },
                      })
                    }
                    className="w-full h-9 px-2.5 rounded-lg border border-gray-200 dark:border-neutral-700 bg-gray-50 dark:bg-neutral-900 text-neutral-800 dark:text-neutral-100"
                  >
                    <option value="compact">Compact</option>
                    <option value="comfortable">Comfortable</option>
                    <option value="airy">Airy</option>
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="text-[11px] font-semibold text-neutral-500 dark:text-neutral-400 block">
                    Paper Texture
                  </span>
                  <select
                    value={state.design.texture}
                    onChange={(e) =>
                      onUpdateState({
                        ...state,
                        design: {
                          ...state.design,
                          texture: e.target.value as PaperTextureKind,
                        },
                      })
                    }
                    className="w-full h-9 px-2.5 rounded-lg border border-gray-200 dark:border-neutral-700 bg-gray-50 dark:bg-neutral-900 text-neutral-800 dark:text-neutral-100"
                  >
                    <option value="plain">Plain</option>
                    <option value="linen">Linen</option>
                    <option value="grid">Grid</option>
                    <option value="dots">Dot Grid</option>
                    <option value="ruled">Ruled Lines</option>
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="text-[11px] font-semibold text-neutral-500 dark:text-neutral-400 block">
                    Divider Style
                  </span>
                  <select
                    value={state.design.dividerStyle}
                    onChange={(e) =>
                      onUpdateState({
                        ...state,
                        design: {
                          ...state.design,
                          dividerStyle: e.target.value as DividerStyleKind,
                        },
                      })
                    }
                    className="w-full h-9 px-2.5 rounded-lg border border-gray-200 dark:border-neutral-700 bg-gray-50 dark:bg-neutral-900 text-neutral-800 dark:text-neutral-100"
                  >
                    <option value="none">None</option>
                    <option value="hairline">Hairline</option>
                    <option value="double">Double Rule</option>
                    <option value="ornament">Diamond Ornament</option>
                    <option value="dots">Three Dots</option>
                  </select>
                </label>
              </div>

              {/* Colors */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                {(
                  [
                    { key: "backgroundColor", label: "Paper" },
                    { key: "textColor", label: "Ink" },
                    { key: "accentColor", label: "Accent" },
                    { key: "mutedColor", label: "Muted" },
                  ] as const
                ).map((c) => (
                  <label key={c.key} className="space-y-1">
                    <span className="text-[11px] font-semibold text-neutral-500 dark:text-neutral-400 block">
                      {c.label}
                    </span>
                    <div className="flex items-center gap-2 h-9 px-2 rounded-lg border border-gray-200 dark:border-neutral-700 bg-gray-50 dark:bg-neutral-900">
                      <input
                        type="color"
                        value={state.design[c.key]}
                        onChange={(e) =>
                          onUpdateState({
                            ...state,
                            design: { ...state.design, [c.key]: e.target.value },
                          })
                        }
                        className="w-6 h-6 rounded border-0 cursor-pointer bg-transparent p-0"
                      />
                      <span className="text-[11px] font-mono text-neutral-600 dark:text-neutral-300">
                        {state.design[c.key]}
                      </span>
                    </div>
                  </label>
                ))}
              </div>

              {/* Headers / Footers */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span className="text-[11px] font-semibold text-neutral-500 dark:text-neutral-400 block">
                    Header Text
                  </span>
                  <input
                    type="text"
                    value={state.design.headerText}
                    onChange={(e) =>
                      onUpdateState({
                        ...state,
                        design: { ...state.design, headerText: e.target.value },
                      })
                    }
                    className="w-full h-9 px-3 rounded-lg border border-gray-200 dark:border-neutral-700 bg-gray-50 dark:bg-neutral-900 text-xs text-neutral-800 dark:text-neutral-100"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] font-semibold text-neutral-500 dark:text-neutral-400 block">
                    Footer Text
                  </span>
                  <input
                    type="text"
                    value={state.design.footerText}
                    onChange={(e) =>
                      onUpdateState({
                        ...state,
                        design: { ...state.design, footerText: e.target.value },
                      })
                    }
                    className="w-full h-9 px-3 rounded-lg border border-gray-200 dark:border-neutral-700 bg-gray-50 dark:bg-neutral-900 text-xs text-neutral-800 dark:text-neutral-100"
                  />
                </label>
              </div>

              {/* Toggles */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs pt-1">
                {(
                  [
                    { key: "showDate", label: "Date & Read Time" },
                    { key: "showCategory", label: "Category Header" },
                    { key: "showPageNumber", label: "Page Numbers" },
                    { key: "showSummary", label: "Summary Quote" },
                    { key: "showTags", label: "Mood Tags" },
                    { key: "showStructuredDetails", label: "Structured Details" },
                    { key: "showDecorativeElements", label: "Decorative Frame" },
                  ] as const
                ).map((item) => (
                  <label
                    key={item.key}
                    className="flex items-center gap-2 text-neutral-700 dark:text-neutral-300 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={state.design[item.key]}
                      onChange={(e) =>
                        onUpdateState({
                          ...state,
                          design: { ...state.design, [item.key]: e.target.checked },
                        })
                      }
                      className="accent-emerald-600"
                    />
                    <span>{item.label}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Image Insertion & Positioning */}
            <div className="rounded-2xl border border-gray-200/80 dark:border-neutral-800 bg-white dark:bg-[#0D1117] p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-neutral-900 dark:text-white flex items-center gap-2">
                  <ImageIcon className="w-4 h-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                  <span>Insert Page Image</span>
                </h3>
                <input
                  ref={imageInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  className="hidden"
                  onChange={(e) => {
                    handleImageUpload(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => imageInputRef.current?.click()}
                    className="h-8 px-3 rounded-lg border border-gray-200 dark:border-neutral-700 text-xs font-semibold text-neutral-800 dark:text-neutral-200 hover:bg-gray-50 dark:hover:bg-neutral-800 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {state.design.insertedImage ? "Replace Image" : "Add Image"}
                  </button>
                  {state.design.insertedImage && (
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateState({
                          ...state,
                          design: { ...state.design, insertedImage: null },
                        })
                      }
                      className="h-8 px-2.5 rounded-lg text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>

              {state.design.insertedImage && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1 text-xs">
                  <label className="space-y-1">
                    <span className="text-[11px] font-semibold text-neutral-500 dark:text-neutral-400 block">
                      Placement
                    </span>
                    <select
                      value={state.design.insertedImage.position}
                      onChange={(e) =>
                        onUpdateState({
                          ...state,
                          design: {
                            ...state.design,
                            insertedImage: {
                              ...state.design.insertedImage!,
                              position: e.target.value as ImagePositionKind,
                            },
                          },
                        })
                      }
                      className="w-full h-9 px-2.5 rounded-lg border border-gray-200 dark:border-neutral-700 bg-gray-50 dark:bg-neutral-900 text-neutral-800 dark:text-neutral-100"
                    >
                      <option value="top">Top Banner</option>
                      <option value="side">Side Column</option>
                      <option value="bottom">Bottom Accent</option>
                      <option value="background">Watermark Background</option>
                    </select>
                  </label>

                  <label className="space-y-1">
                    <span className="text-[11px] font-semibold text-neutral-500 dark:text-neutral-400 flex justify-between font-mono tabular-nums">
                      <span>Width</span>
                      <span>{state.design.insertedImage.widthPercent}%</span>
                    </span>
                    <input
                      type="range"
                      min={30}
                      max={100}
                      value={state.design.insertedImage.widthPercent}
                      onChange={(e) =>
                        onUpdateState({
                          ...state,
                          design: {
                            ...state.design,
                            insertedImage: {
                              ...state.design.insertedImage!,
                              widthPercent: Number(e.target.value),
                            },
                          },
                        })
                      }
                      className="w-full accent-emerald-600 mt-2"
                    />
                  </label>

                  <label className="space-y-1">
                    <span className="text-[11px] font-semibold text-neutral-500 dark:text-neutral-400 block">
                      Caption
                    </span>
                    <input
                      type="text"
                      value={state.design.insertedImage.caption}
                      onChange={(e) =>
                        onUpdateState({
                          ...state,
                          design: {
                            ...state.design,
                            insertedImage: {
                              ...state.design.insertedImage!,
                              caption: e.target.value,
                            },
                          },
                        })
                      }
                      placeholder="Optional caption"
                      className="w-full h-9 px-2.5 rounded-lg border border-gray-200 dark:border-neutral-700 bg-gray-50 dark:bg-neutral-900 text-neutral-800 dark:text-neutral-100"
                    />
                  </label>
                </div>
              )}
            </div>
          </div>

          {/* Right Live Preview */}
          <div className="space-y-3 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                Live Designed Page
              </h3>
              <button
                type="button"
                onClick={() => onOpenExportModal(previewEntry)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Export this page</span>
              </button>
            </div>
            <div className="rounded-2xl border border-gray-200/80 dark:border-neutral-800 bg-gray-100/70 dark:bg-neutral-900/60 p-4 sticky top-24">
              <DesignedPagePreview
                entry={previewEntry}
                state={state}
                readingSpeed={readingSpeed}
              />
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: CANVA INTEGRATION */}
      {subTab === "canva" && (
        <div className="grid grid-cols-1 lg:grid-cols-[1.05fr_0.95fr] gap-5">
          <div className="rounded-2xl border border-gray-200/80 dark:border-neutral-800 bg-white dark:bg-[#0D1117] p-6 space-y-5">
            <div className="space-y-1.5">
              <h3 className="text-base font-bold text-neutral-900 dark:text-white">
                Canva-Compatible Export Workflow
              </h3>
              <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
                Download your designed journal entry in a Canva-ready format, then open Canva to continue illustrating, adding stickers, or printing.
              </p>
            </div>

            <div className="rounded-xl border border-amber-200/80 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/25 p-3.5 flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <p className="leading-relaxed">
                Direct automated upload via the Canva Connect API is optional and not currently connected. This workspace does <strong>not</strong> simulate uploads or claim files were sent to Canva automatically.
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                disabled={isCanvaExporting}
                onClick={() => void handleCanvaDownload("canva-pdf")}
                className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Download className="w-4 h-4" aria-hidden="true" />
                <span>Download Canva PDF</span>
              </button>

              <button
                type="button"
                disabled={isCanvaExporting}
                onClick={() => void handleCanvaDownload("canva-png")}
                className="inline-flex items-center gap-2 h-10 px-4 rounded-xl border border-gray-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 hover:bg-gray-50 dark:hover:bg-neutral-800 disabled:opacity-60 text-neutral-800 dark:text-neutral-100 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <ImageIcon className="w-4 h-4" aria-hidden="true" />
                <span>Download Canva PNG (2x)</span>
              </button>

              <a
                href="https://www.canva.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-colors whitespace-nowrap shrink-0"
              >
                <span>Open Canva</span>
                <ExternalLink className="w-4 h-4" aria-hidden="true" />
              </a>
            </div>

            {canvaExportStatus && (
              <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 p-3.5 space-y-1.5 text-xs text-emerald-800 dark:text-emerald-200">
                <div className="flex items-start gap-2 font-semibold">
                  <Check className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span className="break-all">{canvaExportStatus.message}</span>
                </div>
                {canvaExportStatus.warnings.map((w) => (
                  <p key={w} className="text-[11px] text-amber-800 dark:text-amber-200 pl-6">
                    {w}
                  </p>
                ))}
              </div>
            )}

            <ol className="space-y-3 pt-2 border-t border-gray-100 dark:border-neutral-800 text-xs text-neutral-700 dark:text-neutral-300">
              <li className="flex gap-3">
                <span className="font-mono tabular-nums font-bold text-emerald-600 dark:text-emerald-400">01</span>
                <span>Choose <strong>Download Canva PDF</strong> for editable text boxes and layout elements, or <strong>Download Canva PNG</strong> to preserve custom WOFF/OTF typography exactly as rendered.</span>
              </li>
              <li className="flex gap-3">
                <span className="font-mono tabular-nums font-bold text-emerald-600 dark:text-emerald-400">02</span>
                <span>Click <strong>Open Canva</strong> above and sign into your Canva workspace.</span>
              </li>
              <li className="flex gap-3">
                <span className="font-mono tabular-nums font-bold text-emerald-600 dark:text-emerald-400">03</span>
                <span>In Canva, select <strong>Create a design → Import file</strong> (or drag the downloaded file into <strong>Uploads</strong>) to place and customize your journal page.</span>
              </li>
            </ol>
          </div>

          <div className="rounded-2xl border border-gray-200/80 dark:border-neutral-800 bg-gray-100/70 dark:bg-neutral-900/60 p-4">
            <DesignedPagePreview
              entry={previewEntry}
              state={state}
              readingSpeed={readingSpeed}
              compact
            />
          </div>
        </div>
      )}
    </section>
  );
}
