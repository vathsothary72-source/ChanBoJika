import React, { useState, useEffect } from "react";
import {
  Lock,
  Unlock,
  ShieldCheck,
  X,
  Palette,
  Cpu,
  Package,
  Bot,
  Upload,
  Trash2,
  RotateCcw,
  Check,
  Sparkles,
  Image as ImageIcon,
  RefreshCw,
  Download,
  Activity,
  Plus,
  KeyRound,
  LogOut
} from "lucide-react";
import {
  AiEngineId,
  AiLiveDiagnosticResult,
  BrandConfig,
  LocalAiEndpointsConfig
} from "../types";
import { REAL_STICKERS } from "../data/studioAssets";
import { resetBrandConfig, saveBrandConfig } from "../utils/brand";
import {
  loadStoredGtpcCustomItems,
  loadStoredLocalAiEndpoints,
  parseWhatsappCatalogBlocks,
  saveStoredGtpcCustomItems,
  saveStoredLocalAiEndpoints,
  useOwnerMode
} from "../utils/ownerContext";
import { AiEngineSelector } from "./AiEngineSelector";
import { downloadLocalAiLauncherBat, pingLocalAiServers, LocalAiStatusResult } from "../utils/localAiClient";

interface OwnerWorkspaceModalProps {
  brandConfig: BrandConfig;
  onUpdateBrand: (config: BrandConfig) => void;
  selectedAiEngine: AiEngineId;
  onChangeAiEngine: (engine: AiEngineId) => void;
  onOpenAgentsChat: () => void;
  onShowToast?: (message: string) => void;
  onClose: () => void;
}

type OwnerTabId = "brand" | "ai_system" | "gtpc_admin" | "agents_security";

export const OwnerWorkspaceModal: React.FC<OwnerWorkspaceModalProps> = ({
  brandConfig,
  onUpdateBrand,
  selectedAiEngine,
  onChangeAiEngine,
  onOpenAgentsChat,
  onShowToast,
  onClose
}) => {
  const {
    hasOwnerPin,
    isOwnerUnlocked,
    showDevToolsInStudio,
    gtpcAdminChatId,
    gtpcBotHandle,
    setupOwnerPin,
    unlockOwner,
    unlockOwnerWithoutPin,
    resetOwnerPin,
    lockOwner,
    setShowDevToolsInStudio,
    setGtpcAdminChatId,
    setGtpcBotHandle
  } = useOwnerMode();

  // PIN gate inputs (always initialize empty)
  const [pinInput, setPinInput] = useState<string>("");
  const [confirmPinInput, setConfirmPinInput] = useState<string>("");
  const [pinError, setPinError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<OwnerTabId>("brand");

  // Brand Manager state
  const [config, setConfig] = useState<BrandConfig>(brandConfig);
  const [brandSaved, setBrandSaved] = useState<boolean>(false);
  const [brandError, setBrandError] = useState<string | null>(null);

  // AI Diagnostics & Local Server state
  const [endpoints, setEndpoints] = useState<LocalAiEndpointsConfig>(() =>
    loadStoredLocalAiEndpoints()
  );
  const [localStatus, setLocalStatus] = useState<LocalAiStatusResult | null>(null);
  const [isPingingLocal, setIsPingingLocal] = useState<boolean>(false);
  const [isVerifyingAi, setIsVerifyingAi] = useState<boolean>(false);
  const [aiDiagResults, setAiDiagResults] = useState<AiLiveDiagnosticResult[] | null>(null);
  const [aiStatusSummary, setAiStatusSummary] = useState<{
    hasGemini: boolean;
    activeGeminiPrimary?: string;
    activeTtsModels?: string[];
  } | null>(null);

  // GTPC Admin state
  const [customGtpcCount, setCustomGtpcCount] = useState<number>(
    () => loadStoredGtpcCustomItems().length
  );
  const [importText, setImportText] = useState<string>("");

  // Change PIN inputs (empty by default)
  const [newPin, setNewPin] = useState<string>("");
  const [confirmNewPin, setConfirmNewPin] = useState<string>("");

  useEffect(() => {
    setConfig(brandConfig);
  }, [brandConfig]);

  useEffect(() => {
    if (!isOwnerUnlocked || activeTab !== "ai_system") return;
    fetch("/api/ai/status")
      .then((r) => r.json())
      .then((d) => setAiStatusSummary(d))
      .catch(() => {});
  }, [isOwnerUnlocked, activeTab]);

  const handleSetupPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pinInput.trim().length < 4) {
      setPinError("សូមដាក់លេខកូដសម្ងាត់ Owner យ៉ាងតិច ៤ ខ្ទង់។");
      return;
    }
    if (pinInput.trim() !== confirmPinInput.trim()) {
      setPinError("លេខកូដសម្ងាត់ទាំងពីរមិនដូចគ្នាទេ។");
      return;
    }
    setPinError(null);
    await setupOwnerPin(pinInput.trim());
    setPinInput("");
    setConfirmPinInput("");
    onShowToast?.("បានកំណត់លេខកូដសម្ងាត់ Owner និងដោះសោរួចរាល់!");
  };

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pinInput.trim()) {
      setPinError("សូមវាយលេខកូដសម្ងាត់ Owner។");
      return;
    }
    const ok = await unlockOwner(pinInput.trim());
    if (!ok) {
      setPinError("លេខកូដសម្ងាត់ Owner មិនត្រឹមត្រូវទេ។");
      return;
    }
    setPinError(null);
    setPinInput("");
    onShowToast?.("បានបើកសោផ្ទាំង Owner រួចរាល់!");
  };

  const handleChangePin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPin.trim().length < 4 || newPin.trim() !== confirmNewPin.trim()) {
      onShowToast?.("សូមពិនិត្យលេខកូដថ្មី (យ៉ាងតិច ៤ ខ្ទង់ និងដូចគ្នា)");
      return;
    }
    await setupOwnerPin(newPin.trim());
    setNewPin("");
    setConfirmNewPin("");
    onShowToast?.("បានផ្លាស់ប្តូរលេខកូដសម្ងាត់ Owner ថ្មីរួចរាល់!");
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setBrandError("សូមជ្រើសរើសឯកសាររូបភាព (PNG, JPG, SVG)");
      return;
    }
    setBrandError(null);
    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string;
      if (dataUrl) setConfig((prev) => ({ ...prev, logoUrl: dataUrl }));
    };
    reader.readAsDataURL(file);
  };

  const handleSaveBrand = () => {
    saveBrandConfig(config);
    onUpdateBrand(config);
    setBrandSaved(true);
    setTimeout(() => setBrandSaved(false), 1200);
  };

  const handleVerifyAllAi = async () => {
    setIsVerifyingAi(true);
    try {
      const res = await fetch("/api/ai/verify-all", { method: "POST" });
      const data = await res.json();
      if (Array.isArray(data?.results)) {
        setAiDiagResults(data.results);
      }
    } catch {
      onShowToast?.("មិនអាចផ្ទៀងផ្ទាត់ប្រព័ន្ធ AI បានទេ");
    } finally {
      setIsVerifyingAi(false);
    }
  };

  const handlePingLocal = async () => {
    setIsPingingLocal(true);
    saveStoredLocalAiEndpoints(endpoints);
    try {
      const res = await pingLocalAiServers(endpoints);
      setLocalStatus(res);
    } finally {
      setIsPingingLocal(false);
    }
  };

  const handleImportGtpc = () => {
    const parsed = parseWhatsappCatalogBlocks(importText);
    if (parsed.length === 0) {
      onShowToast?.("រកមិនឃើញលេខកូដ GTPC-XX ដែលត្រឹមត្រូវទេ");
      return;
    }
    const existing = loadStoredGtpcCustomItems();
    const map = new Map<string, (typeof parsed)[number]>();
    for (const p of existing) map.set(p.code, p);
    for (const p of parsed) map.set(p.code, p);
    const next = Array.from(map.values());
    saveStoredGtpcCustomItems(next);
    setCustomGtpcCount(next.length);
    setImportText("");
    onShowToast?.(`បានបញ្ចូលផលិតផលថ្មី ${parsed.length} ឈុតចូល GTPC Catalog!`);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="alen-panel rounded-2xl max-w-2xl w-full p-5 sm:p-6 space-y-5 max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 pb-4 border-b border-[var(--studio-border)]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl studio-surface-2 border border-[var(--studio-border)] flex items-center justify-center shrink-0">
              {isOwnerUnlocked ? (
                <Unlock className="w-5 h-5 text-[var(--studio-accent-gold)]" />
              ) : (
                <Lock className="w-5 h-5 text-[var(--studio-accent-cyan)]" />
              )}
            </div>
            <div>
              <h2 className="text-lg font-bold text-[var(--studio-text)]">
                ផ្ទាំងគ្រប់គ្រងម្ចាស់កម្មវិធី (Owner Console)
              </h2>
              <p className="text-xs text-[var(--studio-muted)]">
                {isOwnerUnlocked
                  ? "គ្រប់គ្រងម៉ាកយីហោ ប្រព័ន្ធ AI, GTPC Admin និងកូដកម្មវិធី"
                  : "ចំណុចកំណត់ឯកជន និងប្រព័ន្ធខាងក្នុងត្រូវបានលាក់ពីអេក្រង់សាធារណៈ"}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Owner Console"
            className="p-2 rounded-lg text-[var(--studio-muted)] hover:text-[var(--studio-text)] hover:bg-[var(--studio-surface-2)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* LOCK GATE */}
        {!isOwnerUnlocked ? (
          <div className="studio-surface rounded-2xl border p-5 sm:p-6 space-y-4 max-w-md mx-auto">
            {!hasOwnerPin && (
              <div className="space-y-3 pb-4 border-b border-[var(--studio-border)]">
                <div className="flex items-center gap-2 text-sm font-bold text-[var(--studio-accent-gold)]">
                  <Unlock className="w-4 h-4" />
                  <span>មិនទាន់មានលេខកូដ PIN ទេ — អាចចូលប្រើផ្ទាល់បានភ្លាម</span>
                </div>
                <p className="text-xs text-[var(--studio-muted)] leading-relaxed">
                  កម្មវិធីមិនមានលេខកូដសម្ងាត់ជាប់ស្រាប់ទេ។ ចុចប៊ូតុងខាងក្រោមដើម្បីបើកផ្ទាំង Owner ភ្លាមៗ ឬបង្កើតលេខកូដ PIN ផ្ទាល់ខ្លួនរបស់អ្នកនៅខាងក្រោម។
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setPinError(null);
                    unlockOwnerWithoutPin();
                    onShowToast?.("បានចូលផ្ទាំង Owner រួចរាល់!");
                  }}
                  className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 text-slate-950 text-sm font-extrabold cursor-pointer hover:opacity-95"
                >
                  ចូលផ្ទាំង Owner ភ្លាម (មិនបាច់ដាក់លេខកូដ)
                </button>
              </div>
            )}

            <form
              onSubmit={hasOwnerPin ? handleUnlock : handleSetupPin}
              className="space-y-3"
            >
              <div className="flex items-center gap-2 text-xs font-bold text-[var(--studio-accent-cyan)]">
                <KeyRound className="w-4 h-4" />
                <span>
                  {hasOwnerPin
                    ? "បញ្ចូលលេខកូដសម្ងាត់ Owner ដែលអ្នកធ្លាប់បង្កើត"
                    : "ឬ បង្កើតលេខកូដសម្ងាត់ Owner (ជម្រើសបន្ថែម ៤+ ខ្ទង់)"}
                </span>
              </div>

              <div>
                <label className="block text-xs font-bold text-[var(--studio-muted)] mb-1">
                  លេខកូដសម្ងាត់ Owner (PIN)
                </label>
                <input
                  type="password"
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value)}
                  placeholder="វាយលេខកូដសម្ងាត់..."
                  className="w-full studio-input rounded-xl border px-3.5 py-2.5 text-sm"
                />
              </div>

              {!hasOwnerPin && (
                <div>
                  <label className="block text-xs font-bold text-[var(--studio-muted)] mb-1">
                    បញ្ជាក់លេខកូដសម្ងាត់ម្ដងទៀត
                  </label>
                  <input
                    type="password"
                    value={confirmPinInput}
                    onChange={(e) => setConfirmPinInput(e.target.value)}
                    placeholder="វាយលេខកូដសម្ងាត់ដូចខាងលើ..."
                    className="w-full studio-input rounded-xl border px-3.5 py-2.5 text-sm"
                  />
                </div>
              )}

              {pinError && (
                <div className="rounded-lg bg-rose-950/60 border border-rose-400/40 px-3 py-2 text-xs text-rose-200">
                  {pinError}
                </div>
              )}

              <button
                type="submit"
                className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-cyan-400 to-amber-400 text-slate-950 text-sm font-extrabold cursor-pointer hover:opacity-95"
              >
                {hasOwnerPin ? "បើកសោ Owner" : "កំណត់លេខកូដ & បើកផ្ទាំង Owner"}
              </button>

              {hasOwnerPin && (
                <button
                  type="button"
                  onClick={() => {
                    resetOwnerPin();
                    setPinError(null);
                    setPinInput("");
                    onShowToast?.("បានកំណត់លេខកូដ Owner ឡើងវិញ និងដោះសោរួចរាល់!");
                  }}
                  className="w-full py-2 px-3 rounded-xl border border-[var(--studio-border)] text-xs font-semibold text-[var(--studio-muted)] hover:text-[var(--studio-text)] cursor-pointer"
                >
                  ភ្លេចលេខកូដ? កំណត់ PIN ឡើងវិញ &amp; ចូលផ្ទាំង Owner
                </button>
              )}
            </form>
          </div>
        ) : (
          <div className="space-y-5">
            {/* Owner Navigation Tabs */}
            <div className="flex flex-wrap items-center gap-1.5 studio-input p-1.5 rounded-xl border">
              {[
                { id: "brand" as OwnerTabId, label: "ម៉ាកយីហោ & Watermark", icon: Palette },
                { id: "ai_system" as OwnerTabId, label: "ប្រព័ន្ធ AI & Local PC", icon: Cpu },
                { id: "gtpc_admin" as OwnerTabId, label: "GTPC & Telegram Admin", icon: Package },
                { id: "agents_security" as OwnerTabId, label: "Agents & សុវត្ថិភាព", icon: Bot }
              ].map((t) => {
                const Icon = t.icon;
                const active = activeTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActiveTab(t.id)}
                    className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                      active
                        ? "bg-gradient-to-r from-cyan-400 to-amber-400 text-slate-950"
                        : "text-[var(--studio-muted)] hover:text-[var(--studio-text)]"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>

            {/* TAB 1: BRAND & WATERMARK */}
            {activeTab === "brand" && (
              <div className="space-y-4">
                {brandError && (
                  <div className="p-2.5 rounded-xl bg-rose-950/70 border border-rose-400/50 text-rose-200 text-xs">
                    {brandError}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[var(--studio-muted)] mb-1">
                      ឈ្មោះម៉ាកយីហោ (Brand Name)
                    </label>
                    <input
                      type="text"
                      value={config.brandName}
                      onChange={(e) => setConfig({ ...config, brandName: e.target.value })}
                      placeholder="J.K StudioAi"
                      className="w-full studio-input rounded-xl border px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[var(--studio-muted)] mb-1">
                      កំណត់សម្គាល់រក្សាសិទ្ធិ (Copyright)
                    </label>
                    <input
                      type="text"
                      value={config.copyrightNotice}
                      onChange={(e) => setConfig({ ...config, copyrightNotice: e.target.value })}
                      placeholder="រក្សាសិទ្ធិផ្តាច់មុខដោយ J.K StudioAi"
                      className="w-full studio-input rounded-xl border px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <div className="studio-surface rounded-xl border p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[var(--studio-text)] flex items-center gap-1.5">
                      <ImageIcon className="w-4 h-4 text-[var(--studio-accent-cyan)]" />
                      រូបភាព Logo ម៉ាកយីហោ
                    </span>
                    {config.logoUrl && (
                      <button
                        type="button"
                        onClick={() => setConfig((p) => ({ ...p, logoUrl: undefined }))}
                        className="inline-flex items-center gap-1 text-xs text-rose-400 hover:underline cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> លុប Logo
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-5 gap-2">
                    {REAL_STICKERS.map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => setConfig((prev) => ({ ...prev, logoUrl: st.imageUrl }))}
                        className={`p-1 rounded-xl border studio-input overflow-hidden cursor-pointer ${
                          config.logoUrl === st.imageUrl
                            ? "border-[var(--studio-accent-gold)] ring-2 ring-amber-400/40"
                            : "border-[var(--studio-border)]"
                        }`}
                        title={st.khmerName}
                      >
                        <img
                          src={st.imageUrl}
                          alt={st.name}
                          referrerPolicy="no-referrer"
                          className="w-full aspect-square object-cover rounded-lg"
                        />
                      </button>
                    ))}
                  </div>

                  <label className="flex items-center justify-center gap-2 p-2.5 border border-dashed border-[var(--studio-border)] hover:border-cyan-400/60 rounded-xl cursor-pointer text-xs font-bold text-[var(--studio-accent-cyan)]">
                    <Upload className="w-4 h-4" />
                    <span>បញ្ចូល Logo ផ្ទាល់ខ្លួន (PNG, JPG, SVG)</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleLogoUpload}
                      className="hidden"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="block font-bold text-[var(--studio-muted)] mb-1">
                      ទីតាំង Watermark
                    </label>
                    <select
                      value={config.logoPosition}
                      onChange={(e) =>
                        setConfig({
                          ...config,
                          logoPosition: e.target.value as BrandConfig["logoPosition"]
                        })
                      }
                      className="w-full studio-input rounded-xl border px-3 py-2"
                    >
                      <option value="bottom-right">ក្រោមខាងស្តាំ</option>
                      <option value="bottom-left">ក្រោមខាងឆ្វេង</option>
                      <option value="top-right">លើខាងស្តាំ</option>
                      <option value="top-left">លើខាងឆ្វេង</option>
                      <option value="center">កណ្តាលអេក្រង់</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-bold text-[var(--studio-muted)] mb-1">
                      បង្ហាញ Watermark
                    </label>
                    <button
                      type="button"
                      onClick={() => setConfig({ ...config, showWatermark: !config.showWatermark })}
                      className={`w-full py-2 px-3 rounded-xl border font-bold cursor-pointer ${
                        config.showWatermark
                          ? "studio-surface-2 border-[var(--studio-accent-cyan)] text-[var(--studio-text)]"
                          : "studio-input text-[var(--studio-muted)]"
                      }`}
                    >
                      {config.showWatermark ? "✓ កំពុងបើកបង្ហាញ" : "✕ បិទ Watermark"}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-[var(--studio-border)]">
                  <button
                    type="button"
                    onClick={() => {
                      const def = resetBrandConfig();
                      setConfig(def);
                      onUpdateBrand(def);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-[var(--studio-muted)] hover:text-[var(--studio-text)] cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    កំណត់ដើមវិញ
                  </button>

                  <button
                    type="button"
                    onClick={handleSaveBrand}
                    className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-gradient-to-r from-cyan-400 to-amber-400 text-slate-950 text-xs font-extrabold cursor-pointer"
                  >
                    {brandSaved ? <Check className="w-4 h-4" /> : <Sparkles className="w-4 h-4" />}
                    {brandSaved ? "បានរក្សាទុក!" : "រក្សាទុកម៉ាកយីហោ"}
                  </button>
                </div>
              </div>
            )}

            {/* TAB 2: AI ENGINE & LOCAL SERVER */}
            {activeTab === "ai_system" && (
              <div className="space-y-4">
                <div className="studio-surface rounded-xl border p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[var(--studio-accent-cyan)]">
                      ជ្រើសរើស AI Engine មេ (Owner Only)
                    </span>
                    <AiEngineSelector
                      value={selectedAiEngine}
                      onChange={onChangeAiEngine}
                      forceVisible
                      compact
                    />
                  </div>

                  <label className="flex items-center justify-between gap-3 pt-2 border-t border-[var(--studio-border)] cursor-pointer text-xs">
                    <span className="font-semibold text-[var(--studio-text)]">
                      បង្ហាញប៊ូតុង AI Engine &amp; Server Controls លើផ្ទាំង Studio (សម្រាប់ Owner ប្រើផ្ទាល់)
                    </span>
                    <input
                      type="checkbox"
                      checked={showDevToolsInStudio}
                      onChange={(e) => setShowDevToolsInStudio(e.target.checked)}
                      className="accent-cyan-400"
                    />
                  </label>
                </div>

                {/* Live Gemini & Backend Check */}
                <div className="studio-surface rounded-xl border p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-bold text-[var(--studio-text)] flex items-center gap-1.5">
                      <Activity className="w-4 h-4 text-[var(--studio-accent-gold)]" />
                      ស្ថានភាព Server AI ({aiStatusSummary?.activeGeminiPrimary || "Gemini"})
                    </div>
                    <button
                      type="button"
                      disabled={isVerifyingAi}
                      onClick={handleVerifyAllAi}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg studio-surface-2 border text-xs font-bold text-[var(--studio-accent-cyan)] cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${isVerifyingAi ? "animate-spin" : ""}`} />
                      ផ្ទៀងផ្ទាត់ AI ទាំងអស់
                    </button>
                  </div>

                  {aiDiagResults && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs pt-1">
                      {aiDiagResults.map((r) => (
                        <div
                          key={r.engineId}
                          className="studio-input rounded-lg border px-3 py-2 flex items-center justify-between"
                        >
                          <span className="font-semibold truncate">{r.name}</span>
                          <span
                            className={`font-mono font-bold ${
                              r.ok ? "text-emerald-400" : "text-amber-400"
                            }`}
                          >
                            {r.ok ? `${r.latencyMs}ms` : "Missing Key"}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Local ComfyUI / TTS Endpoints (Hidden from Public UI) */}
                <div className="studio-surface rounded-xl border p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[var(--studio-accent-gold)]">
                      Local GPU Server (ComfyUI / F5-TTS / XTTS)
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={downloadLocalAiLauncherBat}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg studio-input border text-xs font-bold text-[var(--studio-text)] cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        .BAT Launcher
                      </button>
                      <button
                        type="button"
                        disabled={isPingingLocal}
                        onClick={handlePingLocal}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg studio-surface-2 border text-xs font-bold text-[var(--studio-accent-cyan)] cursor-pointer"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${isPingingLocal ? "animate-spin" : ""}`} />
                        Scan Local
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                    <div>
                      <label className="block text-[var(--studio-muted)] mb-1">ComfyUI URL</label>
                      <input
                        type="text"
                        value={endpoints.comfyUrl}
                        onChange={(e) => setEndpoints({ ...endpoints, comfyUrl: e.target.value })}
                        className="w-full studio-input rounded-lg border px-2.5 py-1.5 font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[var(--studio-muted)] mb-1">F5-TTS URL</label>
                      <input
                        type="text"
                        value={endpoints.f5TtsUrl}
                        onChange={(e) => setEndpoints({ ...endpoints, f5TtsUrl: e.target.value })}
                        className="w-full studio-input rounded-lg border px-2.5 py-1.5 font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[var(--studio-muted)] mb-1">XTTS-v2 URL</label>
                      <input
                        type="text"
                        value={endpoints.xttsUrl}
                        onChange={(e) => setEndpoints({ ...endpoints, xttsUrl: e.target.value })}
                        className="w-full studio-input rounded-lg border px-2.5 py-1.5 font-mono"
                      />
                    </div>
                  </div>

                  {localStatus && (
                    <div className="text-xs text-[var(--studio-muted)]">
                      ComfyUI:{" "}
                      <strong className={localStatus.comfyOnline ? "text-emerald-400" : "text-amber-400"}>
                        {localStatus.comfyOnline ? "Online" : "Offline"}
                      </strong>{" "}
                      · F5-TTS: {localStatus.f5TtsOnline ? "Online" : "Offline"} · XTTS:{" "}
                      {localStatus.xttsOnline ? "Online" : "Offline"}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 3: GTPC ADMIN & TELEGRAM CHAT ID */}
            {activeTab === "gtpc_admin" && (
              <div className="space-y-4">
                <div className="studio-surface rounded-xl border p-4 space-y-3 text-xs">
                  <div className="font-bold text-[var(--studio-accent-gold)]">
                    ការកំណត់ Telegram Bot &amp; Admin Chat ID (លាក់ពីអេក្រង់អតិថិជន)
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-bold text-[var(--studio-muted)] mb-1">
                        Telegram Bot Handle
                      </label>
                      <input
                        type="text"
                        value={gtpcBotHandle}
                        onChange={(e) => setGtpcBotHandle(e.target.value)}
                        className="w-full studio-input rounded-lg border px-3 py-2 text-sm font-mono"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-[var(--studio-muted)] mb-1">
                        Admin Chat ID (Owner Private)
                      </label>
                      <input
                        type="text"
                        value={gtpcAdminChatId}
                        onChange={(e) => setGtpcAdminChatId(e.target.value)}
                        className="w-full studio-input rounded-lg border px-3 py-2 text-sm font-mono tabular-nums"
                      />
                    </div>
                  </div>
                </div>

                <div className="studio-surface rounded-xl border p-4 space-y-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[var(--studio-accent-cyan)]">
                      បន្ថែមឈុត GTPC-17, GTPC-18... ចូល Catalog
                    </span>
                    {customGtpcCount > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          saveStoredGtpcCustomItems([]);
                          setCustomGtpcCount(0);
                          onShowToast?.("បានលុបឈុតបន្ថែមផ្ទាល់ខ្លួន និងរក្សា GTPC-01..16 ដើម");
                        }}
                        className="inline-flex items-center gap-1 text-rose-400 hover:underline font-bold cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        លុបឈុតបន្ថែម ({customGtpcCount})
                      </button>
                    )}
                  </div>

                  <textarea
                    rows={4}
                    value={importText}
                    onChange={(e) => setImportText(e.target.value)}
                    placeholder="បិទភ្ជាប់អត្ថបទតាមទម្រង់ GTPC-17 \n ចំណងជើង \n សម្ភារៈ \n បច្ចេកទេសផលិត \n ការពិពណ៌នា..."
                    className="w-full studio-input rounded-lg border px-3 py-2 text-sm"
                  />

                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={handleImportGtpc}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-400 to-amber-400 text-slate-950 font-extrabold cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      បញ្ចូលទៅ Catalog
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 4: AGENTS & SECURITY */}
            {activeTab === "agents_security" && (
              <div className="space-y-4">
                <div className="studio-surface rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-bold text-[var(--studio-text)] flex items-center gap-2">
                      <Bot className="w-4 h-4 text-[var(--studio-accent-gold)]" />
                      ក្រុមការងារ AI Agents &amp; Code Console
                    </div>
                    <p className="text-xs text-[var(--studio-muted)] mt-0.5">
                      ប្រើប្រាស់បន្ទប់បញ្ជា AI Agents ដើម្បីអាន/កែប្រែកូដ និងពិនិត្យប្រព័ន្ធ (Owner Only)
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenAgentsChat();
                    }}
                    className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-cyan-400 to-amber-400 text-slate-950 text-xs font-extrabold cursor-pointer whitespace-nowrap"
                  >
                    បើក AI Agents Console
                  </button>
                </div>

                <form
                  onSubmit={handleChangePin}
                  className="studio-surface rounded-xl border p-4 space-y-3 text-xs"
                >
                  <div className="font-bold text-[var(--studio-text)] flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-[var(--studio-accent-cyan)]" />
                    ផ្លាស់ប្តូរលេខកូដសម្ងាត់ Owner (PIN)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="password"
                      value={newPin}
                      onChange={(e) => setNewPin(e.target.value)}
                      placeholder="លេខកូដ PIN ថ្មី (យ៉ាងតិច ៤ ខ្ទង់)"
                      className="studio-input rounded-lg border px-3 py-2 text-sm"
                    />
                    <input
                      type="password"
                      value={confirmNewPin}
                      onChange={(e) => setConfirmNewPin(e.target.value)}
                      placeholder="បញ្ជាក់លេខកូដ PIN ថ្មី"
                      className="studio-input rounded-lg border px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        lockOwner();
                        onShowToast?.("បានចាក់សោផ្ទាំង Owner និងលាក់មុខងារឯកជនវិញហើយ!");
                        onClose();
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-rose-400/40 text-rose-400 hover:bg-rose-500/10 font-bold cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      ចាក់សោ Owner វិញ
                    </button>

                    <button
                      type="submit"
                      className="px-4 py-2 rounded-xl studio-surface-2 border text-[var(--studio-text)] font-bold hover:border-cyan-400/60 cursor-pointer"
                    >
                      រក្សាទុក PIN ថ្មី
                    </button>
                  </div>
                </form>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
