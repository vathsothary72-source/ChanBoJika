import React, { useState, useMemo, useEffect } from "react";
import {
  Search,
  Sparkles,
  Copy,
  Check,
  Send,
  Plus,
  Calculator,
  ShieldCheck,
  Loader2,
  ArrowRight,
  Trash2,
  FileSpreadsheet,
  Video,
  ChevronDown,
  ChevronUp,
  Package
} from "lucide-react";
import { INITIAL_GTPC_CATALOG, GtpcProductItem } from "../data/gtpcCatalog";
import { AiEngineId, EraRealmId, Scene, StudioTab } from "../types";
import {
  loadStoredGtpcCustomItems,
  parseWhatsappCatalogBlocks,
  saveStoredGtpcCustomItems,
  useOwnerMode
} from "../utils/ownerContext";

export interface GtpcCatalogStudioProps {
  selectedAiEngine: AiEngineId;
  onSwitchTab: (tab: StudioTab) => void;
  onSendToPromptVideo: (promptText: string, title: string, voiceoverKhmer?: string) => void;
  onApplyGeneratedStory: (
    scenes: Scene[],
    append: boolean,
    title?: string,
    synopsis?: string,
    eraRealm?: EraRealmId
  ) => void;
  onShowToast?: (message: string) => void;
}

type FilterMode = "all" | "10y" | "20y" | "priced";

export const GtpcCatalogStudio: React.FC<GtpcCatalogStudioProps> = ({
  selectedAiEngine,
  onSwitchTab,
  onSendToPromptVideo,
  onApplyGeneratedStory,
  onShowToast
}) => {
  const { isOwnerUnlocked, gtpcAdminChatId, gtpcBotHandle } = useOwnerMode();
  const [customItems, setCustomItems] = useState<GtpcProductItem[]>(() =>
    loadStoredGtpcCustomItems()
  );

  // Search, paste & quote inputs MUST initialize completely empty
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [filterMode, setFilterMode] = useState<FilterMode>("all");
  const [showImportDrawer, setShowImportDrawer] = useState<boolean>(false);
  const [importText, setImportText] = useState<string>("");

  const [selectedCode, setSelectedCode] = useState<string>("GTPC-01");
  const [isOrderDeskOpen, setIsOrderDeskOpen] = useState<boolean>(false);
  const [customerName, setCustomerName] = useState<string>("");
  const [customerPhone, setCustomerPhone] = useState<string>("");
  const [areaSqmInput, setAreaSqmInput] = useState<string>("");
  const [includeGrilleGlassSet, setIncludeGrilleGlassSet] = useState<boolean>(false);
  const [orderNote, setOrderNote] = useState<string>("");

  const [generatingCode, setGeneratingCode] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    const onSync = (e: Event) => {
      const detail = (e as CustomEvent<GtpcProductItem[]>).detail;
      if (Array.isArray(detail)) {
        setCustomItems(detail);
      }
    };
    window.addEventListener("jk-gtpc-catalog-sync", onSync);
    return () => window.removeEventListener("jk-gtpc-catalog-sync", onSync);
  }, []);

  const updateCustomItems = (
    updater: GtpcProductItem[] | ((prev: GtpcProductItem[]) => GtpcProductItem[])
  ) => {
    setCustomItems((prev) => {
      const next = typeof updater === "function" ? updater(prev) : updater;
      saveStoredGtpcCustomItems(next);
      return next;
    });
  };

  const allItems = useMemo(() => {
    const map = new Map<string, GtpcProductItem>();
    for (const item of INITIAL_GTPC_CATALOG) {
      map.set(item.code, item);
    }
    for (const custom of customItems) {
      map.set(custom.code, custom);
    }
    return Array.from(map.values());
  }, [customItems]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allItems.filter((item) => {
      if (filterMode === "10y" && item.warrantyYears !== 10) return false;
      if (filterMode === "20y" && item.warrantyYears !== 20) return false;
      if (filterMode === "priced" && !item.priceLabel && item.category !== "automation") {
        return false;
      }
      if (!q) return true;
      return (
        item.code.toLowerCase().includes(q) ||
        item.title.toLowerCase().includes(q) ||
        item.materials.toLowerCase().includes(q) ||
        item.process.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q)
      );
    });
  }, [allItems, searchQuery, filterMode]);

  const selectedProduct = useMemo(
    () => allItems.find((i) => i.code === selectedCode) || allItems[0],
    [allItems, selectedCode]
  );

  const areaSqm = Number(areaSqmInput) > 0 ? Number(areaSqmInput) : 0;
  const estimatedSubtotal = useMemo(() => {
    if (!selectedProduct?.unitPriceUsd || areaSqm <= 0) return null;
    const base = selectedProduct.unitPriceUsd * areaSqm;
    const addon =
      selectedProduct.code === "GTPC-15" && includeGrilleGlassSet ? 180 : 0;
    return base + addon;
  }, [selectedProduct, areaSqm, includeGrilleGlassSet]);

  const count20Year = useMemo(
    () => allItems.filter((i) => i.warrantyYears === 20).length,
    [allItems]
  );

  const handleCopy = async (key: string, text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      onShowToast?.(`បានចម្លង ${label} រួចរាល់!`);
      setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2000);
    } catch {
      onShowToast?.("មិនអាចចម្លងបានទេ");
    }
  };

  const handleImportCatalog = () => {
    const parsed = parseWhatsappCatalogBlocks(importText);
    if (parsed.length === 0) {
      onShowToast?.("រកមិនឃើញលេខកូដ GTPC-XX ដែលត្រឹមត្រូវទេ សូមពិនិត្យទម្រង់អត្ថបទ");
      return;
    }
    updateCustomItems((prev) => {
      const merged = new Map<string, GtpcProductItem>();
      for (const p of prev) merged.set(p.code, p);
      for (const p of parsed) merged.set(p.code, p);
      return Array.from(merged.values());
    });
    setImportText("");
    setShowImportDrawer(false);
    onShowToast?.(`បានបញ្ចូលផលិតផលថ្មីចំនួន ${parsed.length} ឈុតទៅក្នុង Catalog!`);
  };

  const handleExportExcelCsv = () => {
    const headers = [
      "លេខកូដ (Code)",
      "ឈ្មោះផលិតផល (Product Title)",
      "សម្ភារៈ (Materials)",
      "បច្ចេកទេសផលិត (Process)",
      "ព័ត៌មានលម្អិត (Description)",
      "ការធានា (Warranty)",
      "តម្លៃ (Price)"
    ];
    const escapeCsv = (val: string) =>
      `"${String(val || "").replace(/"/g, '""').replace(/\r?\n/g, " ")}"`;

    const rows = allItems.map((item) =>
      [
        item.code,
        item.title,
        item.materials,
        item.process,
        item.description,
        `${item.warrantyYears} ឆ្នាំ`,
        item.priceLabel || "តាមកុម្ម៉ង់"
      ]
        .map(escapeCsv)
        .join(",")
    );

    const csvContent = "\uFEFF" + [headers.map(escapeCsv).join(","), ...rows].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Guang-Tong-Powder-Coat-GTPC-01-${allItems.length}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onShowToast?.("បានទាញយកតារាង Excel (.CSV UTF-8) សម្រាប់ Guang Tong Powder Coat!");
  };

  const buildVideoPrompt = (item: GtpcProductItem) =>
    `Cinematic 8K architectural showcase of ${item.title} (${item.code}) made with ${item.materials}. Fabrication highlight: ${item.process}. Crisp matte black / metallic powder coating finish, precision laser welding sparks and smooth macro camera pan, natural architectural daylight, ${item.warrantyYears}-year rust-free industrial craft by Guang Tong Powder Coat.`;

  const buildKhmerVoiceover = (item: GtpcProductItem) =>
    `${item.code}: ${item.title}។ ផលិតពី ${item.materials} ដោយបច្ចេកទេស ${item.process}។ ${item.description}។`;

  const handleExportPromptsTxt = () => {
    const body = allItems
      .map(
        (item) =>
          `=== ${item.code}: ${item.title} ===\n[VIDEO PROMPT EN]\n${buildVideoPrompt(
            item
          )}\n\n[VOICEOVER KHMER]\n${buildKhmerVoiceover(item)}\n`
      )
      .join("\n--------------------------------------------------\n\n");
    const blob = new Blob([body], { type: "text/plain;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Guang-Tong-GTPC-01-${allItems.length}-Video-Prompts.txt`;
    a.click();
    URL.revokeObjectURL(url);
    onShowToast?.(`បានទាញយកឯកសារ Prompt វីដេអូទាំង ${allItems.length} ឈុត (.TXT)!`);
  };

  const handleGenerateAdScript = async (item: GtpcProductItem) => {
    setGeneratingCode(item.code);
    try {
      const prompt = `បង្កើតស្គ្រីបវីដេអូផ្សព្វផ្សាយពាណិជ្ជកម្ម និងនិទានរឿងគុណភាពរោងចក្រ Guang Tong Powder Coat សម្រាប់ផលិតផល ${item.code}: ${item.title}។ សម្ភារៈ: ${item.materials}។ បច្ចេកទេសផលិត: ${item.process}។ ចំណុចពិសេស: ${item.description}។ ធានាគុណភាពមិនច្រេះ ${item.warrantyYears} ឆ្នាំ${item.priceLabel ? ` (${item.priceLabel})` : ""}។`;

      const res = await fetch("/api/ai/generate-story", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt,
          genre: "commercial brand storytelling",
          characterCount: 2,
          tone: "trustworthy modern industrial showcase",
          selectedModel: selectedAiEngine
        })
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || data.error || "មិនអាចបង្កើតស្គ្រីបផ្សព្វផ្សាយបានទេ");
      }
      const rawScenes = Array.isArray(data.scenes) ? data.scenes : [];
      if (rawScenes.length === 0) {
        throw new Error("AI មិនទាន់បានបង្កើតឈុតសន្ទនាទេ");
      }
      const formattedScenes: Scene[] = rawScenes.map((s: any, idx: number) => ({
        id: `scene-gtpc-${Date.now()}-${idx}`,
        characterId: String(s?.characterId || "narrator"),
        emotion: String(s?.emotion || "ម៉ឺងម៉ាត់"),
        text: String(s?.text || "")
      }));

      onApplyGeneratedStory(
        formattedScenes,
        false,
        String(data.title || `${item.code}: ${item.title}`),
        String(data.synopsis || item.description),
        "auto"
      );
    } catch (err: any) {
      onShowToast?.(err?.message || "មានបញ្ហាក្នុងការបង្កើតស្គ្រីប AI");
    } finally {
      setGeneratingCode(null);
    }
  };

  const buildTelegramOrderSummary = () => {
    const lines = [
      `[Guang Tong Powder Coat · ការកុម្ម៉ង់ថ្មី]`,
      `កូដផលិតផល: ${selectedProduct.code} — ${selectedProduct.title}`,
      `សម្ភារៈ: ${selectedProduct.materials}`,
      `ការធានា: មិនច្រេះ ${selectedProduct.warrantyYears} ឆ្នាំ`,
      customerName.trim() ? `អតិថិជន: ${customerName.trim()}` : null,
      customerPhone.trim() ? `លេខទូរស័ព្ទ: ${customerPhone.trim()}` : null,
      areaSqm > 0 ? `ទំហំ / បរិមាណ: ${areaSqm} m²` : null,
      selectedProduct.priceLabel ? `តម្លៃឯកតា: ${selectedProduct.priceLabel}` : null,
      selectedProduct.code === "GTPC-15" && includeGrilleGlassSet
        ? `បន្ថែមឈុតជម្រឹងផ្កាចន្ទ + កញ្ចក់: +$180`
        : null,
      estimatedSubtotal !== null
        ? `ប៉ាន់ស្មានតម្លៃសរុប: $${estimatedSubtotal.toLocaleString("en-US", {
            minimumFractionDigits: 0,
            maximumFractionDigits: 2
          })}`
        : null,
      orderNote.trim() ? `កំណត់សម្គាល់ការដ្ឋាន: ${orderNote.trim()}` : null,
      isOwnerUnlocked
        ? `Bot: ${gtpcBotHandle} · Chat ID: ${gtpcAdminChatId}`
        : `Telegram Order: ${gtpcBotHandle}`
    ].filter(Boolean);
    return lines.join("\n");
  };

  return (
    <div className="space-y-6">
      {/* 1. Clean Header & Search Controls */}
      <section className="alen-panel rounded-2xl border p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-semibold text-[var(--studio-accent-cyan)]">
              <span>Guang Tong Powder Coat</span>
              <span aria-hidden="true" className="text-[var(--studio-muted)]">·</span>
              <span className="text-[var(--studio-muted)] tabular-nums">
                {allItems.length} ឈុត ({count20Year} ឈុតធានា ២០ ឆ្នាំ)
              </span>
            </div>

            <h1 className="font-angkor text-2xl sm:text-3xl font-bold text-[var(--studio-text)] leading-snug">
              បញ្ជីផលិតផល GTPC-01 ដល់ GTPC-{String(allItems.length).padStart(2, "0")}
            </h1>

            <p className="text-sm text-[var(--studio-muted)] max-w-2xl leading-relaxed">
              ជ្រើសរើសកូដផលិតផលខាងឆ្វេង ដើម្បីមើលព័ត៌មានលម្អិត បង្កើតវីដេអូផ្សព្វផ្សាយ AI ឬគណនាតម្លៃកុម្ម៉ង់ Telegram។
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {isOwnerUnlocked && (
              <button
                type="button"
                onClick={() => setShowImportDrawer((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border studio-surface-2 text-xs font-bold text-[var(--studio-text)] hover:border-cyan-400/60 cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5 text-[var(--studio-accent-gold)]" />
                បន្ថែមឈុតថ្មី
              </button>
            )}
            <button
              type="button"
              onClick={handleExportPromptsTxt}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border studio-surface-2 text-xs font-bold text-[var(--studio-accent-cyan)] hover:border-cyan-400/60 cursor-pointer whitespace-nowrap"
            >
              <Video className="w-3.5 h-3.5" />
              Export .TXT
            </button>
            <button
              type="button"
              onClick={handleExportExcelCsv}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-400 to-amber-400 text-slate-950 text-xs font-extrabold shadow-xs hover:opacity-95 cursor-pointer whitespace-nowrap"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Export Excel (.CSV)
            </button>
          </div>
        </div>

        {/* Collapsible Custom Block Importer (Owner Only) */}
        {isOwnerUnlocked && showImportDrawer && (
          <div className="studio-surface rounded-xl border p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[var(--studio-accent-gold)]">
                បិទភ្ជាប់បញ្ជី GTPC-17, GTPC-18... ពី WhatsApp ឬ Telegram
              </span>
              {customItems.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    updateCustomItems([]);
                    onShowToast?.("បានលុបឈុតបន្ថែមផ្ទាល់ខ្លួន និងរក្សាឈុត GTPC-01..16 ដើម");
                  }}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-rose-400 hover:underline cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  លុបឈុតបន្ថែម ({customItems.length})
                </button>
              )}
            </div>
            <textarea
              rows={4}
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              placeholder="បិទភ្ជាប់អត្ថបទតាមទម្រង់ GTPC-17 \n ចំណងជើង \n សម្ភារៈ \n បច្ចេកទេសផលិត \n ការពិពណ៌នា..."
              className="w-full studio-input rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-400/50"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowImportDrawer(false)}
                className="px-3.5 py-1.5 rounded-lg border studio-input text-xs font-semibold text-[var(--studio-muted)] cursor-pointer"
              >
                បិទ
              </button>
              <button
                type="button"
                onClick={handleImportCatalog}
                className="px-4 py-1.5 rounded-lg bg-gradient-to-r from-cyan-400 to-amber-400 text-slate-950 text-xs font-extrabold cursor-pointer"
              >
                បញ្ចូលទៅ Catalog
              </button>
            </div>
          </div>
        )}

        {/* Filter Bar + Search Input */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-1 border-t border-[var(--studio-border)]">
          <div className="flex flex-wrap items-center gap-2 pt-2 md:pt-0">
            {[
              { id: "all" as FilterMode, label: `ទាំងអស់ (${allItems.length})` },
              { id: "10y" as FilterMode, label: "ធានា ១០ ឆ្នាំ" },
              { id: "20y" as FilterMode, label: "ធានា ២០ ឆ្នាំ" },
              { id: "priced" as FilterMode, label: "មានតម្លៃ & Bot" }
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterMode(tab.id)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer whitespace-nowrap ${
                  filterMode === tab.id
                    ? "bg-gradient-to-r from-cyan-400 to-amber-400 text-slate-950 border-amber-300"
                    : "studio-input text-[var(--studio-muted)] hover:text-[var(--studio-text)]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative w-full md:w-80">
            <Search className="w-4 h-4 text-[var(--studio-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ស្វែងរកកូដ GTPC, KBS STEEL, អ៊ីណុក..."
              aria-label="Search GTPC catalog"
              className="w-full studio-input rounded-lg border pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-400/50"
            />
          </div>
        </div>
      </section>

      {/* 2. Clean Master-Detail Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Master List: Calm, compact clickable rows */}
        <aside className="lg:col-span-5 studio-surface rounded-2xl border overflow-hidden">
          <div className="px-4 py-3 border-b border-[var(--studio-border)] flex items-center justify-between text-xs font-bold text-[var(--studio-muted)]">
            <span className="flex items-center gap-1.5 text-[var(--studio-text)]">
              <Package className="w-4 h-4 text-[var(--studio-accent-cyan)]" />
              បញ្ជីកូដផលិតផល
            </span>
            <span className="tabular-nums">{filteredItems.length} ឈុត</span>
          </div>

          {filteredItems.length === 0 ? (
            <div className="p-8 text-center space-y-3">
              <div className="text-sm font-bold text-[var(--studio-text)]">
                មិនមានផលិតផលត្រូវនឹងពាក្យស្វែងរកនេះទេ
              </div>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setFilterMode("all");
                }}
                className="text-xs font-bold text-[var(--studio-accent-cyan)] hover:underline cursor-pointer"
              >
                បង្ហាញផលិតផលទាំងអស់វិញ
              </button>
            </div>
          ) : (
            <div className="divide-y divide-[var(--studio-border)] max-h-[680px] overflow-y-auto">
              {filteredItems.map((item) => {
                const isSelected = item.code === selectedProduct.code;
                return (
                  <button
                    key={item.code}
                    type="button"
                    onClick={() => setSelectedCode(item.code)}
                    className={`w-full text-left px-4 py-3.5 transition-colors cursor-pointer flex items-start justify-between gap-3 ${
                      isSelected
                        ? "studio-surface-2"
                        : "hover:bg-[var(--studio-surface-2)]/50"
                    }`}
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`font-mono text-xs font-extrabold tabular-nums ${
                            isSelected
                              ? "text-[var(--studio-accent-cyan)]"
                              : "text-[var(--studio-muted)]"
                          }`}
                        >
                          {item.code}
                        </span>
                        {item.priceLabel && (
                          <span className="text-xs font-bold text-[var(--studio-accent-gold)] tabular-nums">
                            {item.priceLabel}
                          </span>
                        )}
                      </div>
                      <div className="text-sm font-bold text-[var(--studio-text)] leading-snug line-clamp-1">
                        {item.title}
                      </div>
                    </div>

                    <span className="shrink-0 text-xs font-semibold text-emerald-400 tabular-nums pt-0.5">
                      {item.warrantyYears} ឆ្នាំ
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </aside>

        {/* Right Detail Workspace: Single Active Item + Collapsible Order Calculator */}
        <section className="lg:col-span-7 space-y-5">
          {/* Active Product Details Card */}
          <article className="alen-panel rounded-2xl border p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--studio-border)] pb-4">
              <div className="flex items-center gap-3">
                <span className="font-mono text-sm font-extrabold text-[var(--studio-accent-cyan)] tabular-nums px-2.5 py-1 rounded-lg studio-input border">
                  {selectedProduct.code}
                </span>
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-400 tabular-nums">
                  <ShieldCheck className="w-4 h-4" />
                  ធានាមិនច្រេះ {selectedProduct.warrantyYears} ឆ្នាំ
                </span>
              </div>

              {selectedProduct.priceLabel && (
                <div className="text-base font-extrabold text-[var(--studio-accent-gold)] tabular-nums">
                  {selectedProduct.priceLabel}
                </div>
              )}
            </div>

            <div className="space-y-4">
              <h2 className="font-angkor text-xl sm:text-2xl font-bold text-[var(--studio-text)] leading-snug">
                {selectedProduct.title}
              </h2>

              <dl className="space-y-3 text-sm leading-relaxed">
                <div className="studio-surface rounded-xl border p-3.5">
                  <dt className="text-xs font-bold text-[var(--studio-accent-gold)] mb-1">
                    សម្ភារៈ (Materials)
                  </dt>
                  <dd className="text-[var(--studio-text)]">{selectedProduct.materials}</dd>
                </div>

                <div className="studio-surface rounded-xl border p-3.5">
                  <dt className="text-xs font-bold text-[var(--studio-accent-cyan)] mb-1">
                    បច្ចេកទេសផលិត (Process)
                  </dt>
                  <dd className="text-[var(--studio-text)]">{selectedProduct.process}</dd>
                </div>

                <div className="studio-surface rounded-xl border p-3.5">
                  <dt className="text-xs font-bold text-[var(--studio-muted)] mb-1">
                    ព័ត៌មានលម្អិត (Description)
                  </dt>
                  <dd className="text-[var(--studio-text)]">{selectedProduct.description}</dd>
                </div>
              </dl>
            </div>

            {/* Clean Primary Actions */}
            <div className="pt-3 border-t border-[var(--studio-border)] flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() =>
                  onSendToPromptVideo(
                    buildVideoPrompt(selectedProduct),
                    `${selectedProduct.code} — ${selectedProduct.title}`,
                    buildKhmerVoiceover(selectedProduct)
                  )
                }
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-cyan-400 to-amber-400 text-slate-950 text-xs font-extrabold hover:opacity-95 cursor-pointer whitespace-nowrap"
              >
                <Video className="w-4 h-4" />
                បង្កើតវីដេអូ Prompt AI
              </button>

              <button
                type="button"
                disabled={generatingCode === selectedProduct.code}
                onClick={() => handleGenerateAdScript(selectedProduct)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border studio-surface-2 text-xs font-bold text-[var(--studio-text)] hover:border-cyan-400/60 disabled:opacity-60 cursor-pointer whitespace-nowrap"
              >
                {generatingCode === selectedProduct.code ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    កំពុងសរសេរស្គ្រីប...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4 text-[var(--studio-accent-gold)]" />
                    ស្គ្រីបវីដេអូ AI
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() =>
                  handleCopy(
                    `prompt-${selectedProduct.code}`,
                    buildVideoPrompt(selectedProduct),
                    `Video Prompt ${selectedProduct.code}`
                  )
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border studio-input text-xs font-bold text-[var(--studio-text)] hover:border-cyan-400/60 cursor-pointer whitespace-nowrap"
              >
                {copiedKey === `prompt-${selectedProduct.code}` ? (
                  <Check className="w-4 h-4 text-emerald-400" />
                ) : (
                  <Copy className="w-4 h-4 text-[var(--studio-accent-cyan)]" />
                )}
                Copy Prompt
              </button>
            </div>
          </article>

          {/* Collapsible Quote Calculator & Telegram Order Desk */}
          <div className="studio-surface rounded-2xl border overflow-hidden">
            <button
              type="button"
              onClick={() => setIsOrderDeskOpen((prev) => !prev)}
              className="w-full px-5 py-4 flex items-center justify-between gap-3 text-left hover:bg-[var(--studio-surface-2)]/50 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <Calculator className="w-5 h-5 text-[var(--studio-accent-gold)] shrink-0" />
                <div>
                  <div className="text-sm font-bold text-[var(--studio-text)]">
                    គណនាតម្លៃ &amp; កុម្ម៉ង់តាម Telegram (@Xyz_gatedoor_bot)
                  </div>
                  <div className="text-xs text-[var(--studio-muted)]">
                    គណនាតម្លៃតាមទំហំ m² និងចម្លងបញ្ជីកុម្ម៉ង់សម្រាប់ {selectedProduct.code}
                  </div>
                </div>
              </div>
              {isOrderDeskOpen ? (
                <ChevronUp className="w-4 h-4 text-[var(--studio-muted)] shrink-0" />
              ) : (
                <ChevronDown className="w-4 h-4 text-[var(--studio-muted)] shrink-0" />
              )}
            </button>

            {isOrderDeskOpen && (
              <div className="px-5 pb-5 pt-2 border-t border-[var(--studio-border)] space-y-4 text-sm">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[var(--studio-muted)] mb-1">
                      ឈ្មោះអតិថិជន
                    </label>
                    <input
                      type="text"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="បញ្ចូលឈ្មោះ..."
                      className="w-full studio-input rounded-lg border px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[var(--studio-muted)] mb-1">
                      លេខទូរស័ព្ទ
                    </label>
                    <input
                      type="text"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="012 / 096..."
                      className="w-full studio-input rounded-lg border px-3 py-2 text-sm tabular-nums"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[var(--studio-muted)] mb-1">
                    ទំហំការដ្ឋាន (m²) {selectedProduct.priceLabel ? `· ${selectedProduct.priceLabel}` : ""}
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.1"
                    value={areaSqmInput}
                    onChange={(e) => setAreaSqmInput(e.target.value)}
                    placeholder="ឧ. 12.5 m² (ទទេតាមលំនាំដើម)"
                    className="w-full studio-input rounded-lg border px-3 py-2 text-sm tabular-nums"
                  />
                </div>

                {selectedProduct.code === "GTPC-15" && (
                  <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-[var(--studio-text)]">
                    <input
                      type="checkbox"
                      checked={includeGrilleGlassSet}
                      onChange={(e) => setIncludeGrilleGlassSet(e.target.checked)}
                      className="rounded border-[var(--studio-border)]"
                    />
                    បន្ថែមឈុតជម្រឹងផ្កាចន្ទ ($100) + កញ្ចក់ ($80) = $180
                  </label>
                )}

                <div>
                  <label className="block text-xs font-bold text-[var(--studio-muted)] mb-1">
                    កំណត់សម្គាល់ការដ្ឋាន / ពណ៌ចំហុយ
                  </label>
                  <textarea
                    rows={2}
                    value={orderNote}
                    onChange={(e) => setOrderNote(e.target.value)}
                    placeholder="ឧ. ពណ៌ខ្មៅរលោង ឬប្រផេះ, ទីតាំងការដ្ឋាន..."
                    className="w-full studio-input rounded-lg border px-3 py-2 text-sm"
                  />
                </div>

                {estimatedSubtotal !== null && (
                  <div className="studio-surface-2 rounded-xl border p-3.5 flex items-center justify-between">
                    <span className="text-xs font-bold text-[var(--studio-muted)]">
                      ប៉ាន់ស្មានតម្លៃសរុប
                    </span>
                    <span className="text-xl font-extrabold text-[var(--studio-accent-gold)] tabular-nums">
                      ${estimatedSubtotal.toLocaleString("en-US", {
                        minimumFractionDigits: 0,
                        maximumFractionDigits: 2
                      })}
                    </span>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="text-xs text-[var(--studio-muted)] tabular-nums">
                    Telegram Bot: <strong className="text-[var(--studio-accent-cyan)]">{gtpcBotHandle}</strong>
                    {isOwnerUnlocked && (
                      <>
                        {" "}
                        · Admin ID: <strong className="text-[var(--studio-text)]">{gtpcAdminChatId}</strong>
                      </>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        handleCopy(
                          "telegram-order",
                          buildTelegramOrderSummary(),
                          "សំណុំកុម្ម៉ង់ Telegram"
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-400 to-amber-400 text-slate-950 text-xs font-extrabold cursor-pointer whitespace-nowrap"
                    >
                      {copiedKey === "telegram-order" ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      ចម្លងបញ្ជីកុម្ម៉ង់
                    </button>
                    <a
                      href="https://t.me/Xyz_gatedoor_bot"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border studio-surface-2 text-xs font-bold text-[var(--studio-accent-cyan)] hover:border-cyan-400/60 whitespace-nowrap"
                    >
                      <Send className="w-3.5 h-3.5" />
                      បើក Bot
                    </a>
                  </div>
                </div>

                <div className="pt-2 border-t border-[var(--studio-border)] flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => onSwitchTab("single_voice")}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg studio-input border text-xs font-bold text-[var(--studio-text)] hover:border-cyan-400/60 cursor-pointer"
                  >
                    <span>អានសំឡេង AI</span>
                    <ArrowRight className="w-3 h-3 text-[var(--studio-accent-cyan)]" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onSwitchTab("chik_along")}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg studio-input border text-xs font-bold text-[var(--studio-text)] hover:border-cyan-400/60 cursor-pointer"
                  >
                    <span>កាត់តវីដេអូ Pro Timeline</span>
                    <ArrowRight className="w-3 h-3 text-[var(--studio-accent-cyan)]" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
