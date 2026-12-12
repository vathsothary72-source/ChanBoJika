import React, { useState } from "react";
import {
  Film,
  Sparkles,
  Volume2,
  Video,
  Download,
  Clapperboard,
  Box,
  Radio,
  Bot,
  Layers,
  Palette,
  Pin,
  Disc,
  Compass,
  Package,
  Lock,
  Unlock
} from "lucide-react";
import { AiEngineId, StudioTab, BrandConfig, StudioThemeId } from "../types";
import { STUDIO_IMAGES } from "../data/studioAssets";
import { AiEngineSelector } from "./AiEngineSelector";
import { getStoredAiEngine, setStoredAiEngine } from "../utils/aiRegistry";
import { STUDIO_THEMES, getStoredStudioTheme, applyStudioTheme } from "../utils/theme";
import { ToolbarRingTrigger, useToolbarAutoHide } from "./ToolbarAutoHideRing";
import { useOwnerMode } from "../utils/ownerContext";

interface HeaderProps {
  currentTab: StudioTab;
  onTabChange: (tab: StudioTab) => void;
  sceneCount: number;
  brandConfig: BrandConfig;
  onOpenBrandManager: () => void;
  selectedAiEngine?: AiEngineId;
  onChangeAiEngine?: (engine: AiEngineId) => void;
  onOpenAgentsChat?: () => void;
  studioTheme?: StudioThemeId;
  onChangeStudioTheme?: (theme: StudioThemeId) => void;
}

export const Header: React.FC<HeaderProps> = ({
  currentTab,
  onTabChange,
  sceneCount,
  brandConfig,
  onOpenBrandManager,
  selectedAiEngine,
  onChangeAiEngine,
  onOpenAgentsChat,
  studioTheme,
  onChangeStudioTheme
}) => {
  const [localAiEngine, setLocalAiEngine] = useState<AiEngineId>(() => getStoredAiEngine());
  const [localTheme, setLocalTheme] = useState<StudioThemeId>(() => getStoredStudioTheme());
  const activeAiEngine = selectedAiEngine ?? localAiEngine;
  const activeTheme = studioTheme ?? localTheme;
  const { isOwnerUnlocked } = useOwnerMode();

  const {
    headerRef,
    autoHideEnabled,
    isToolbarVisible,
    revealToolbar,
    toggleAutoHide,
    headerInteractionProps
  } = useToolbarAutoHide();

  const handleEngineChange = (next: AiEngineId) => {
    setStoredAiEngine(next);
    setLocalAiEngine(next);
    onChangeAiEngine?.(next);
  };

  const handleThemeChange = (next: StudioThemeId) => {
    applyStudioTheme(next);
    setLocalTheme(next);
    onChangeStudioTheme?.(next);
  };

  const cycleTheme = () => {
    const idx = STUDIO_THEMES.findIndex((t) => t.id === activeTheme);
    const next = STUDIO_THEMES[(idx + 1) % STUDIO_THEMES.length];
    handleThemeChange(next.id);
  };

  const isStoryGroup = ["storyline", "generator", "batch_import", "translate", "cinema_8k"].includes(
    currentTab
  );
  const isVoiceGroup = ["single_voice", "characters"].includes(currentTab);

  const navItems: Array<{
    id: StudioTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    active: boolean;
    badge?: string;
  }> = [
    {
      id: "prompt_video",
      label: "Prompt Video",
      icon: Sparkles,
      active: currentTab === "prompt_video"
    },
    {
      id: "gtpc_catalog",
      label: "GTPC Catalog",
      icon: Package,
      active: currentTab === "gtpc_catalog",
      badge: "16"
    },
    {
      id: "workflow_guide",
      label: "10-Step Guide",
      icon: Compass,
      active: currentTab === "workflow_guide"
    },
    {
      id: "downloader",
      label: "ទាញយក",
      icon: Download,
      active: currentTab === "downloader"
    },
    {
      id: "cinema_ai",
      label: "ភាពយន្ត AI",
      icon: Clapperboard,
      active: currentTab === "cinema_ai"
    },
    {
      id: "ajika_studio",
      label: "AJIKA 5-Step",
      icon: Layers,
      active: currentTab === "ajika_studio"
    },
    {
      id: "three_stage",
      label: "3D ឈុតឆាក",
      icon: Box,
      active: currentTab === "three_stage"
    },
    {
      id: "chik_along",
      label: "កាត់ត Pro",
      icon: Video,
      active: currentTab === "chik_along"
    },
    {
      id: "storyline",
      label: "សាច់រឿង",
      icon: Film,
      active: isStoryGroup,
      badge: sceneCount > 0 ? `${sceneCount}` : undefined
    },
    {
      id: "live_voice",
      label: "សន្ទនាផ្ទាល់",
      icon: Radio,
      active: currentTab === "live_voice"
    },
    {
      id: "single_voice",
      label: "សំឡេង AI",
      icon: Volume2,
      active: isVoiceGroup
    }
  ];

  const activeThemeMeta = STUDIO_THEMES.find((t) => t.id === activeTheme) || STUDIO_THEMES[0];

  return (
    <>
      <ToolbarRingTrigger
        visible={autoHideEnabled && !isToolbarVisible}
        onReveal={revealToolbar}
      />

      <header
        ref={headerRef}
        {...headerInteractionProps}
        className={`${
          autoHideEnabled ? "fixed top-0 inset-x-0" : "sticky top-0"
        } z-40 studio-header backdrop-blur-md border-b shadow-sm transition-all duration-300 ease-out ${
          isToolbarVisible
            ? "translate-y-0 opacity-100"
            : "-translate-y-full opacity-0 pointer-events-none"
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Row 1: Brand Identity + Single-Line Subtitle (Left) & Organized Utility Cluster (Right) */}
          <div className="flex flex-wrap items-center justify-between gap-3 py-2.5 border-b border-[var(--studio-border)]/60">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl studio-surface-2 border border-[var(--studio-border)] overflow-hidden shadow-xs shrink-0">
                <img
                  src={brandConfig.logoUrl || STUDIO_IMAGES.alienBaby}
                  alt="J.K StudioAi"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="min-w-0 flex flex-col justify-center">
                <div className="flex items-center gap-2.5 flex-wrap sm:flex-nowrap">
                  <span className="font-future tracking-wider text-base sm:text-lg font-extrabold text-[var(--studio-text)] whitespace-nowrap leading-[1.5]">
                    {brandConfig.brandName || "J.K StudioAi"}
                  </span>
                  <span aria-hidden="true" className="hidden md:inline text-[var(--studio-accent-gold)]">
                    ·
                  </span>
                  <span className="hidden md:inline font-angkor-sub text-xs font-semibold text-[var(--studio-accent-gold)] whitespace-nowrap leading-[1.85]">
                    ស្ទូឌីយោផលិត ទាញយក និងកាត់តវីដេអូ AI
                  </span>
                </div>
                <div className="md:hidden font-angkor-sub text-[11px] font-semibold text-[var(--studio-accent-gold)] whitespace-nowrap truncate max-w-[230px] leading-[1.85]">
                  ស្ទូឌីយោផលិត ទាញយក និងកាត់តវីដេអូ AI
                </div>
              </div>
            </div>

            {/* Mobile Controls */}
            <div className="lg:hidden flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={cycleTheme}
                title="ប្តូរ Theme Style"
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border studio-surface-2 text-xs font-bold whitespace-nowrap cursor-pointer"
              >
                <Palette className="w-3.5 h-3.5 text-amber-400" />
                <span>{activeThemeMeta.shortLabel}</span>
              </button>
              {isOwnerUnlocked && onOpenAgentsChat && (
                <button
                  type="button"
                  onClick={onOpenAgentsChat}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-cyan-400/45 bg-cyan-500/15 text-xs font-bold whitespace-nowrap cursor-pointer"
                >
                  <Bot className="w-3.5 h-3.5 text-amber-400" />
                  <span>Agents</span>
                </button>
              )}
              <button
                type="button"
                onClick={onOpenBrandManager}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border studio-surface-2 text-xs font-semibold whitespace-nowrap cursor-pointer"
              >
                {isOwnerUnlocked ? (
                  <Unlock className="w-3.5 h-3.5 text-[var(--studio-accent-gold)]" />
                ) : (
                  <Lock className="w-3.5 h-3.5 text-[var(--studio-accent-cyan)]" />
                )}
                <span>Owner</span>
              </button>
              <button
                type="button"
                onClick={toggleAutoHide}
                title={autoHideEnabled ? "ចាក់សោបង្ហាញ Toolbar ជាប់" : "បើក Toolbar Auto-Hide Ring"}
                className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-bold whitespace-nowrap cursor-pointer ${
                  autoHideEnabled
                    ? "border-cyan-400/60 bg-cyan-500/20 text-[var(--studio-accent-cyan)]"
                    : "studio-surface-2 text-[var(--studio-accent-gold)]"
                }`}
              >
                {autoHideEnabled ? (
                  <Disc className="w-3.5 h-3.5" />
                ) : (
                  <Pin className="w-3.5 h-3.5" />
                )}
                <span>Ring</span>
              </button>
            </div>

            {/* Desktop Controls */}
            <div className="hidden lg:flex items-center gap-2 shrink-0">
              <AiEngineSelector
                value={activeAiEngine}
                onChange={handleEngineChange}
                compact
              />

              <div
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg border studio-surface-2 shrink-0"
                title="ជ្រើសរើសរចនាប័ទ្ម Theme Style ទូទាំងកម្មវិធី"
              >
                <Palette className="w-3.5 h-3.5 text-[var(--studio-accent-gold)] shrink-0" />
                <select
                  aria-label="Theme Style"
                  value={activeTheme}
                  onChange={(e) => handleThemeChange(e.target.value as StudioThemeId)}
                  className="bg-transparent text-xs font-bold text-[var(--studio-text)] outline-none cursor-pointer pr-1 leading-[1.7]"
                >
                  {STUDIO_THEMES.map((t) => (
                    <option key={t.id} value={t.id} className="bg-slate-900 text-white">
                      {t.shortLabel}
                    </option>
                  ))}
                </select>
              </div>

              {isOwnerUnlocked && onOpenAgentsChat && (
                <button
                  type="button"
                  onClick={onOpenAgentsChat}
                  title="បើកផ្ទាំងបញ្ជាក្រុមការងារ AI Agents"
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-cyan-400/45 hover:border-amber-300/70 bg-cyan-500/15 hover:bg-cyan-500/25 text-xs font-bold text-[var(--studio-text)] transition-all cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Bot className="w-3.5 h-3.5 text-[var(--studio-accent-gold)]" />
                  <span>Agents</span>
                </button>
              )}

              <button
                type="button"
                onClick={onOpenBrandManager}
                title="បើកផ្ទាំងគ្រប់គ្រង Owner (ម៉ាកយីហោ, AI & ការកំណត់ឯកជន)"
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border studio-surface-2 hover:border-amber-300/70 text-xs font-bold text-[var(--studio-text)] transition-all cursor-pointer whitespace-nowrap shrink-0"
              >
                {isOwnerUnlocked ? (
                  <Unlock className="w-3.5 h-3.5 text-[var(--studio-accent-gold)]" />
                ) : (
                  <Lock className="w-3.5 h-3.5 text-[var(--studio-accent-cyan)]" />
                )}
                <span>{isOwnerUnlocked ? "Owner (Unlocked)" : "Owner"}</span>
              </button>

              <button
                type="button"
                onClick={toggleAutoHide}
                title={
                  autoHideEnabled
                    ? "Toolbar Auto-Hide Ring កំពុងបើក (ចុចដើម្បីបង្ហាញជាប់)"
                    : "Toolbar កំពុងបង្ហាញជាប់ (ចុចដើម្បីបើក Auto-Hide Ring)"
                }
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  autoHideEnabled
                    ? "border-cyan-400/50 bg-cyan-500/15 text-[var(--studio-accent-cyan)]"
                    : "studio-surface-2 hover:border-amber-300/70 text-[var(--studio-accent-gold)]"
                }`}
              >
                {autoHideEnabled ? (
                  <Disc className="w-3.5 h-3.5 animate-spin" style={{ animationDuration: "8s" }} />
                ) : (
                  <Pin className="w-3.5 h-3.5" />
                )}
                <span className="font-future">{autoHideEnabled ? "Ring Auto" : "Pinned"}</span>
              </button>
            </div>
          </div>

          {/* Row 2: Clean Orderly Studio Navigation Tabs */}
          <div className="py-2 flex items-center justify-center">
            <nav className="flex items-center gap-1.5 studio-input px-2 py-1.5 rounded-xl border overflow-x-auto max-w-full scrollbar-none">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    id={`nav-tab-${item.id}`}
                    onClick={() => onTabChange(item.id)}
                    className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer border leading-[1.85] ${
                      item.active
                        ? "bg-gradient-to-r from-cyan-400 to-amber-400 text-slate-950 border-amber-300 shadow-sm"
                        : "text-[var(--studio-muted)] hover:text-[var(--studio-text)] hover:bg-cyan-500/10 border-transparent"
                    }`}
                  >
                    <Icon
                      className={`w-3.5 h-3.5 shrink-0 ${
                        item.active ? "text-slate-950" : "text-[var(--studio-accent-cyan)]"
                      }`}
                    />
                    <span>{item.label}</span>
                    {item.badge && (
                      <span className="ml-0.5 px-1.5 py-0.5 rounded bg-slate-950 text-amber-300 font-mono text-[10px] font-bold tabular-nums leading-none">
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>
        </div>
      </header>
    </>
  );
};
