import React, { useState } from "react";
import {
  AiEngineId,
  BrandConfig,
  CinemaResolutionTarget,
  DirectorShotCard,
  DirectorStoryboardPlan,
  EraRealmId,
  HybridCinemaAspect,
  HybridFilmDirectionPlan,
  HybridLightingPreset,
  Scene
} from "../types";
import {
  ACTOR_GALLERY_CHOICES,
  ERA_REALM_PRESETS,
  getEraBackdropUrl
} from "../data/studioAssets";
import { CHARACTERS } from "../data/characters";
import { downloadFile } from "../utils/audio";
import {
  ActorIsolationMode,
  directHybridFilmWithAI,
  generateDirectorStoryboardWithAI,
  HybridRenderResult,
  renderDirectorStoryboardFilm,
  renderHybridLiveActionVideo
} from "../utils/hybridFilmRenderer";
import { fileToOptimizedDataUrl } from "../utils/talkingObjectGenerator";
import {
  Camera,
  Check,
  Clapperboard,
  Download,
  Film,
  ImagePlus,
  Layers,
  Loader2,
  Send,
  Sparkles,
  Upload,
  Video
} from "lucide-react";

interface HybridFilmDirectorPanelProps {
  brandConfig: BrandConfig;
  activeAiEngine: AiEngineId;
  onChangeAiEngine: (engine: AiEngineId) => void;
  onSendVideoToTimeline: (videoUrl: string, durationSec: number, title: string) => void;
  onSendStoryboardScenes?: (
    scenes: Scene[],
    title?: string,
    synopsis?: string,
    eraRealm?: EraRealmId
  ) => void;
}

type HybridSubMode = "hybrid_compositor" | "director_storyboard";

const LIGHTING_PRESETS: Array<{ id: HybridLightingPreset; label: string }> = [
  { id: "golden_cinema", label: "Golden Cinema 3200K" },
  { id: "neon_shanghai", label: "Neon Cyber Rim" },
  { id: "angkor_mist", label: "Angkor Dawn Mist" },
  { id: "crimson_thriller", label: "Crimson Cop Thriller" },
  { id: "moonlit_sword", label: "Moonlit Wuxia Blue" }
];

export const HybridFilmDirectorPanel: React.FC<HybridFilmDirectorPanelProps> = ({
  brandConfig,
  activeAiEngine,
  onChangeAiEngine,
  onSendVideoToTimeline,
  onSendStoryboardScenes
}) => {
  const [subMode, setSubMode] = useState<HybridSubMode>("hybrid_compositor");

  // --- Shared Cinema Specs ---
  const [aspectRatio, setAspectRatio] = useState<HybridCinemaAspect>("21:9");
  const [resolution, setResolution] = useState<CinemaResolutionTarget>("4K");

  // --- Sub-mode A: Hybrid Live-Action + AI Scene Replacement ---
  const [actorVideoUrl, setActorVideoUrl] = useState<string>("");
  const [actorImageUrl, setActorImageUrl] = useState<string>(ACTOR_GALLERY_CHOICES[0].url);
  const [actorSourceName, setActorSourceName] = useState<string>(ACTOR_GALLERY_CHOICES[0].label);
  const [customBackdropUrl, setCustomBackdropUrl] = useState<string>("");
  const [customBackdropName, setCustomBackdropName] = useState<string>("");

  const [targetRealm, setTargetRealm] = useState<Exclude<EraRealmId, "auto">>("modern_urban");
  const [lightingPreset, setLightingPreset] = useState<HybridLightingPreset>("neon_shanghai");
  const [costumeStyle, setCostumeStyle] = useState<string>("");
  const [hybridPrompt, setHybridPrompt] = useState<string>("");
  const [hybridMusicFile, setHybridMusicFile] = useState<File | null>(null);
  const [isolationMode, setIsolationMode] = useState<ActorIsolationMode>("soft_feather");
  const [chromaStrength, setChromaStrength] = useState<number>(0.45);
  const [actorScale, setActorScale] = useState<number>(0.95);
  const [hybridDurationSec, setHybridDurationSec] = useState<number>(10);

  const [hybridPlan, setHybridPlan] = useState<HybridFilmDirectionPlan | null>(null);
  const [hybridRenderResult, setHybridRenderResult] = useState<HybridRenderResult | null>(null);
  const [isHybridBusy, setIsHybridBusy] = useState<boolean>(false);
  const [hybridProgress, setHybridProgress] = useState<{ pct: number; msg: string } | null>(null);
  const [hybridError, setHybridError] = useState<string | null>(null);

  // --- Sub-mode B: Director-Level Multi-Shot Storyboard ---
  const [sbConcept, setSbConcept] = useState<string>("");
  const [sbMusicFile, setSbMusicFile] = useState<File | null>(null);
  const [sbEraHint, setSbEraHint] = useState<EraRealmId>("modern_urban");
  const [sbTotalDuration, setSbTotalDuration] = useState<number>(60);
  const [sbShotCount, setSbShotCount] = useState<number>(6);
  const [sbRefImgDataUrl, setSbRefImgDataUrl] = useState<string>("");
  const [sbRefImgMime, setSbRefImgMime] = useState<string>("image/jpeg");
  const [sbRefImgName, setSbRefImgName] = useState<string>("");

  const [storyboardPlan, setStoryboardPlan] = useState<DirectorStoryboardPlan | null>(null);
  const [sbRenderResult, setSbRenderResult] = useState<HybridRenderResult | null>(null);
  const [isSbGenerating, setIsSbGenerating] = useState<boolean>(false);
  const [isSbRendering, setIsSbRendering] = useState<boolean>(false);
  const [sbProgress, setSbProgress] = useState<{ pct: number; msg: string } | null>(null);
  const [sbError, setSbError] = useState<string | null>(null);

  const handleUploadActorMedia = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setHybridError(null);
    if (file.type.startsWith("video/")) {
      const objUrl = URL.createObjectURL(file);
      setActorVideoUrl(objUrl);
      setActorImageUrl("");
      setActorSourceName(file.name);
    } else {
      try {
        const { dataUrl } = await fileToOptimizedDataUrl(file, 1024);
        setActorImageUrl(dataUrl);
        setActorVideoUrl("");
        setActorSourceName(file.name);
      } catch {
        setActorImageUrl(URL.createObjectURL(file));
        setActorVideoUrl("");
        setActorSourceName(file.name);
      }
    }
  };

  const handleUploadCustomBackdrop = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const { dataUrl } = await fileToOptimizedDataUrl(file, 1280);
      setCustomBackdropUrl(dataUrl);
      setCustomBackdropName(file.name);
    } catch {
      setCustomBackdropUrl(URL.createObjectURL(file));
      setCustomBackdropName(file.name);
    }
  };

  const handleRunHybridComposite = async () => {
    if (isHybridBusy) return;
    setIsHybridBusy(true);
    setHybridError(null);
    setHybridProgress({ pct: 8, msg: "កំពុងវិភាគឆាក ពន្លឺ និងសម្លៀកបំពាក់ដោយ AI Director..." });

    if (!hybridPrompt.trim()) {
      setHybridError("សូមសរសេរពាក្យបញ្ជាឆាក Hybrid & VFX ជាមុនសិន!");
      setIsHybridBusy(false);
      return;
    }

    try {
      const plan = await directHybridFilmWithAI({
        prompt: hybridPrompt.trim(),
        targetScenePreset: targetRealm,
        lightingPreset,
        costumeStyle: costumeStyle.trim() || "រក្សាសម្លៀកបំពាក់ដើម",
        aspectRatio,
        resolution,
        targetDurationSec: hybridDurationSec,
        actorMediaKind: actorVideoUrl ? "video" : "image",
        selectedModel: activeAiEngine
      });
      setHybridPlan(plan);

      const rendered = await renderHybridLiveActionVideo({
        plan,
        actorVideoUrl: actorVideoUrl || undefined,
        actorImageUrl: actorImageUrl || undefined,
        customBackdropUrl: customBackdropUrl || undefined,
        customMusicFile: hybridMusicFile,
        isolationMode,
        chromaStrength,
        actorScale,
        aspectRatio,
        resolution,
        durationSec: hybridDurationSec,
        brandConfig,
        onProgress: (pct, msg) => setHybridProgress({ pct, msg })
      });
      setHybridRenderResult(rendered);
      setHybridProgress(null);
    } catch (err: unknown) {
      setHybridError(
        err instanceof Error ? err.message : "មានបញ្ហាក្នុងការផ្សំវីដេអូ Hybrid AI"
      );
      setHybridProgress(null);
    } finally {
      setIsHybridBusy(false);
    }
  };

  const handleUploadSbReference = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSbRefImgName(file.name);
    const { dataUrl, mimeType } = await fileToOptimizedDataUrl(file, 960);
    setSbRefImgMime(mimeType || file.type || "image/jpeg");
    setSbRefImgDataUrl(dataUrl);
  };

  const handleGenerateStoryboard = async () => {
    if (isSbGenerating || !sbConcept.trim()) return;
    setIsSbGenerating(true);
    setSbError(null);
    setSbRenderResult(null);
    try {
      const plan = await generateDirectorStoryboardWithAI({
        concept: sbConcept,
        targetDurationSec: sbTotalDuration,
        aspectRatio,
        resolution,
        shotCount: sbShotCount,
        eraRealmHint: sbEraHint,
        referenceImageBase64: sbRefImgDataUrl || undefined,
        referenceMimeType: sbRefImgMime,
        selectedModel: activeAiEngine
      });
      setStoryboardPlan(plan);
    } catch (err: unknown) {
      setSbError(
        err instanceof Error ? err.message : "មិនអាចបង្កើត Director Storyboard បានទេ"
      );
    } finally {
      setIsSbGenerating(false);
    }
  };

  const updateShotField = (shotId: string, patch: Partial<DirectorShotCard>) => {
    setStoryboardPlan((prev) =>
      prev
        ? {
            ...prev,
            shots: prev.shots.map((s) => (s.id === shotId ? { ...s, ...patch } : s))
          }
        : null
    );
  };

  const handleRenderStoryboardPreview = async () => {
    if (!storyboardPlan || isSbRendering) return;
    setIsSbRendering(true);
    setSbError(null);
    setSbProgress({ pct: 6, msg: "ចាប់ផ្តើមផលិតវីដេអូភាពយន្ត Director Storyboard..." });
    try {
      const rendered = await renderDirectorStoryboardFilm({
        plan: storyboardPlan,
        customMusicFile: sbMusicFile,
        brandConfig,
        onProgress: (pct, msg) => setSbProgress({ pct, msg })
      });
      setSbRenderResult(rendered);
      setSbProgress(null);
    } catch (err: unknown) {
      setSbError(
        err instanceof Error ? err.message : "មិនអាច Render Storyboard ជាវីដេអូបានទេ"
      );
      setSbProgress(null);
    } finally {
      setIsSbRendering(false);
    }
  };

  const handleSendShotsToStoryline = () => {
    if (!storyboardPlan || !onSendStoryboardScenes) return;
    const approved = storyboardPlan.shots.filter((s) => s.approved);
    const chosen = approved.length > 0 ? approved : storyboardPlan.shots;
    const converted: Scene[] = chosen.map((s, idx) => ({
      id: `sb-scene-${Date.now()}-${idx}`,
      characterId: s.characterId || "narrator",
      emotion: s.microExpressionCue.slice(0, 28) || "ម៉ឺងម៉ាត់",
      text: s.dialogueOrActionKhmer,
      videoDirectorNote: `${s.shotSize} · ${s.cameraLanguage} · ${s.lightingSetup}`
    }));
    onSendStoryboardScenes(
      converted,
      storyboardPlan.titleKhmer,
      storyboardPlan.synopsisKhmer,
      storyboardPlan.eraRealm
    );
  };

  const approvedShotsCount = storyboardPlan
    ? storyboardPlan.shots.filter((s) => s.approved).length
    : 0;
  const approvedRatioPct =
    storyboardPlan && storyboardPlan.shots.length > 0
      ? Math.round((approvedShotsCount / storyboardPlan.shots.length) * 100)
      : 0;

  return (
    <div className="space-y-5">
      {/* Top Studio Bar: Mode Switcher + Flagship Engine Selector + 4K / 21:9 Specs */}
      <div className="bg-[#070E20] rounded-xl border border-cyan-400/25 p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSubMode("hybrid_compositor")}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold border transition-colors cursor-pointer flex items-center gap-2 ${
              subMode === "hybrid_compositor"
                ? "bg-amber-400 text-slate-950 border-amber-300"
                : "bg-[#040814] text-slate-200 border-slate-800 hover:border-cyan-400/40"
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>ស្ទូឌីយ៉ូភាពយន្ត Hybrid (iQIYI NadouPro)</span>
          </button>
          <button
            type="button"
            onClick={() => setSubMode("director_storyboard")}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold border transition-colors cursor-pointer flex items-center gap-2 ${
              subMode === "director_storyboard"
                ? "bg-cyan-400 text-slate-950 border-cyan-300"
                : "bg-[#040814] text-slate-200 border-slate-800 hover:border-cyan-400/40"
            }`}
          >
            <Clapperboard className="w-3.5 h-3.5" />
            <span>Director Storyboard (万兴剧厂 · 30s–3m)</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5">
            {(
              [
                { id: "seedance-2.5", label: "Seedance 2.5" },
                { id: "kling-4.0", label: "Kling 4.0" },
                { id: "hailuo-2.3", label: "Hailuo 2.3" },
                { id: "auto", label: "Auto AI" }
              ] as Array<{ id: AiEngineId; label: string }>
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => onChangeAiEngine(m.id)}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                  activeAiEngine === m.id
                    ? "bg-rose-500 text-white border-rose-400"
                    : "bg-[#040814] text-slate-300 border-slate-800 hover:border-cyan-400/40"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <div className="h-4 w-px bg-slate-800 hidden sm:block" />

          <div className="flex items-center gap-2 text-xs font-mono tabular-nums">
            <select
              value={aspectRatio}
              onChange={(e) => setAspectRatio(e.target.value as HybridCinemaAspect)}
              className="px-2.5 py-1.5 rounded-lg bg-[#040814] border border-cyan-400/30 text-cyan-200 font-bold"
              aria-label="Aspect ratio"
            >
              <option value="21:9">21:9 Anamorphic</option>
              <option value="16:9">16:9 Widescreen</option>
              <option value="9:16">9:16 Vertical</option>
            </select>
            <select
              value={resolution}
              onChange={(e) => setResolution(e.target.value as CinemaResolutionTarget)}
              className="px-2.5 py-1.5 rounded-lg bg-[#040814] border border-cyan-400/30 text-amber-300 font-bold"
              aria-label="Resolution target"
            >
              <option value="4K">4K Cinema</option>
              <option value="1080p">1080p HD</option>
            </select>
          </div>
        </div>
      </div>

      {/* ================================================================= */}
      {/* SUB-MODE A: HYBRID AI FILM STUDIO (iQIYI / NadouPro Workflow)     */}
      {/* ================================================================= */}
      {subMode === "hybrid_compositor" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Controls */}
          <div className="lg:col-span-7 bg-[#070E20] rounded-xl border border-slate-800 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
              <div>
                <h2 className="text-sm font-extrabold text-white">
                  ផ្សំការថតតួអង្គពិតជាមួយផ្ទៃខាងក្រោយ ពន្លឺ និងសម្លៀកបំពាក់ AI
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Kling 4.0 · Seedance 2.5 · Hailuo 2.3 — រក្សាការសម្ដែងដើមរបស់តួអង្គ 100%
                </p>
              </div>
            </div>

            {/* 1. Live-Action Source + Custom AI Backdrop */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="bg-[#040814] rounded-xl border border-slate-800 p-3.5 space-y-2.5">
                <div className="text-xs font-bold text-cyan-200">
                  ១. វីដេអូ ឬរូបតួអង្គពិត (Live-Action Source)
                </div>
                <label className="w-full py-2 px-3 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/40 text-xs font-bold text-cyan-100 flex items-center justify-center gap-2 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span className="truncate">{actorSourceName || "Upload វីដេអូ/រូបតួអង្គពិត"}</span>
                  <input
                    type="file"
                    accept="video/*,image/*"
                    onChange={handleUploadActorMedia}
                    className="hidden"
                  />
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {ACTOR_GALLERY_CHOICES.slice(0, 4).map((actor) => (
                    <button
                      key={actor.id}
                      type="button"
                      onClick={() => {
                        setActorVideoUrl("");
                        setActorImageUrl(actor.url);
                        setActorSourceName(actor.label);
                      }}
                      className="flex items-center gap-1 px-1.5 py-1 rounded bg-[#081228] hover:bg-cyan-500/20 border border-slate-700 text-[10px] text-slate-200 cursor-pointer"
                    >
                      <img src={actor.url} alt={actor.label} className="w-4 h-4 rounded object-cover" />
                      <span className="truncate max-w-[72px]">{actor.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="bg-[#040814] rounded-xl border border-slate-800 p-3.5 space-y-2.5">
                <div className="text-xs font-bold text-amber-200">
                  ២. ផ្ទៃខាងក្រោយ AI ជំនួស (AI Set / Backdrop)
                </div>
                <select
                  value={targetRealm}
                  onChange={(e) => setTargetRealm(e.target.value as Exclude<EraRealmId, "auto">)}
                  className="w-full px-3 py-2 rounded-lg bg-[#081228] border border-slate-700 text-xs text-white"
                >
                  {ERA_REALM_PRESETS.map((preset) => (
                    <option key={preset.id} value={preset.id}>
                      {preset.khmerName}
                    </option>
                  ))}
                </select>
                <label className="w-full py-1.5 px-3 rounded-lg bg-[#081228] hover:bg-[#0E1E42] border border-slate-700 text-[11px] font-semibold text-slate-200 flex items-center justify-center gap-1.5 cursor-pointer">
                  <ImagePlus className="w-3.5 h-3.5 text-amber-300" />
                  <span className="truncate">
                    {customBackdropName || "ឬ Upload ផ្ទៃឆាកផ្ទាល់ខ្លួន"}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleUploadCustomBackdrop}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            {/* 2. Lighting, Costume & Chroma Controls */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">
                  ពន្លឺ &amp; បរិយាកាស (Lighting)
                </label>
                <select
                  value={lightingPreset}
                  onChange={(e) => setLightingPreset(e.target.value as HybridLightingPreset)}
                  className="w-full px-3 py-2 rounded-lg bg-[#040814] border border-slate-700 text-xs text-white"
                >
                  {LIGHTING_PRESETS.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">
                  កាត់តួអង្គចេញពីផ្ទៃដើម (Keying)
                </label>
                <select
                  value={isolationMode}
                  onChange={(e) => setIsolationMode(e.target.value as ActorIsolationMode)}
                  className="w-full px-3 py-2 rounded-lg bg-[#040814] border border-slate-700 text-xs text-white"
                >
                  <option value="soft_feather">Cinema Feather Cutout</option>
                  <option value="chroma_green">Green Screen Chroma Key</option>
                  <option value="luma_studio">Dark Studio Luma Key</option>
                  <option value="full_blend">Full Frame Color Blend</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">
                  រយៈពេលឈុត (<span className="font-mono tabular-nums">{hybridDurationSec}s</span>)
                </label>
                <select
                  value={hybridDurationSec}
                  onChange={(e) => setHybridDurationSec(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg bg-[#040814] border border-slate-700 text-xs font-mono tabular-nums text-white"
                >
                  <option value={8}>8 វិនាទី (Fast Preview)</option>
                  <option value={12}>12 វិនាទី (Standard)</option>
                  <option value={18}>18 វិនាទី (Drama Cut)</option>
                  <option value={30}>30 វិនាទី (Seedance Direct)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">
                  កម្រិតកាត់ផ្ទៃ Chroma/Luma (<span className="font-mono tabular-nums">{Math.round(chromaStrength * 100)}%</span>)
                </label>
                <input
                  type="range"
                  min={0.1}
                  max={0.95}
                  step={0.05}
                  value={chromaStrength}
                  onChange={(e) => setChromaStrength(Number(e.target.value))}
                  className="w-full accent-amber-400"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">
                  ទំហំតួអង្គលើឆាក (<span className="font-mono tabular-nums">{Math.round(actorScale * 100)}%</span>)
                </label>
                <input
                  type="range"
                  min={0.6}
                  max={1.25}
                  step={0.05}
                  value={actorScale}
                  onChange={(e) => setActorScale(Number(e.target.value))}
                  className="w-full accent-cyan-400"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">
                  កែសម្រួលសម្លៀកបំពាក់ &amp; Rim Light
                </label>
                <input
                  type="text"
                  value={costumeStyle}
                  onChange={(e) => setCostumeStyle(e.target.value)}
                  placeholder="ឧ. រក្សាសម្លៀកបំពាក់ដើម ឬបន្ថែម Rim Light..."
                  className="w-full px-3 py-2 rounded-lg bg-[#040814] border border-slate-700 text-xs text-white outline-none focus:border-cyan-400 placeholder-slate-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">
                  ពាក្យបញ្ជាឆាក Hybrid &amp; VFX
                </label>
                <input
                  type="text"
                  value={hybridPrompt}
                  onChange={(e) => setHybridPrompt(e.target.value)}
                  placeholder="សរសេរអធិប្បាយផ្ទៃខាងក្រោយ ភ្លៀង ពន្លឺកុន 21:9..."
                  className="w-full px-3 py-2 rounded-lg bg-[#040814] border border-slate-700 text-xs text-white outline-none focus:border-cyan-400 placeholder-slate-500"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label className="flex-1 py-2 px-3 rounded-lg bg-[#040814] hover:bg-[#0D1A36] border border-slate-700 text-xs text-cyan-200 flex items-center justify-between cursor-pointer truncate">
                <span className="truncate">
                  {hybridMusicFile ? `🎵 ${hybridMusicFile.name}` : "Upload ភ្លេងផ្ទាល់ខ្លួន MP3/WAV (មិនដាក់ក៏បាន)"}
                </span>
                <Upload className="w-3.5 h-3.5 text-amber-300 shrink-0 ml-2" />
                <input
                  type="file"
                  accept="audio/*"
                  onChange={(e) => setHybridMusicFile(e.target.files?.[0] || null)}
                  className="hidden"
                />
              </label>
              {hybridMusicFile && (
                <button
                  type="button"
                  onClick={() => setHybridMusicFile(null)}
                  className="px-2.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 cursor-pointer"
                >
                  ដកភ្លេង
                </button>
              )}
            </div>

            {hybridError && (
              <div className="p-3 rounded-lg bg-rose-500/15 border border-rose-400/40 text-xs text-rose-200">
                {hybridError}
              </div>
            )}

            <button
              type="button"
              onClick={handleRunHybridComposite}
              disabled={isHybridBusy}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-400 via-orange-400 to-rose-400 text-slate-950 font-extrabold text-sm flex items-center justify-center gap-2 hover:brightness-110 transition-all cursor-pointer disabled:opacity-60"
            >
              {isHybridBusy ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span className="font-mono tabular-nums">
                    {hybridProgress?.pct ?? 10}% — {hybridProgress?.msg || "កំពុងផ្សំ Hybrid..."}
                  </span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>ដឹកនាំ &amp; ផ្សំវីដេអូភាពយន្ត Hybrid ({aspectRatio} · {resolution})</span>
                </>
              )}
            </button>
          </div>

          {/* Right Preview Monitor */}
          <div className="lg:col-span-5 bg-[#070E20] rounded-xl border border-slate-800 p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-xs font-extrabold text-cyan-200 uppercase tracking-wider">
                Hybrid Output Monitor
              </h3>
              <span className="text-[11px] font-mono tabular-nums text-slate-400">
                {aspectRatio} · {resolution}
                {hybridPlan?._aiMeta?.resolvedEngine ? ` · ${hybridPlan._aiMeta.resolvedEngine}` : ""}
              </span>
            </div>

            <div className="studio-media-stage rounded-xl bg-[#030610] border border-slate-800 overflow-hidden aspect-video flex items-center justify-center relative">
              {hybridRenderResult ? (
                <video
                  key={hybridRenderResult.videoUrl}
                  src={hybridRenderResult.videoUrl}
                  controls
                  autoPlay
                  loop
                  playsInline
                  className="w-full h-full object-contain"
                />
              ) : (
                <div className="relative w-full h-full flex items-center justify-center">
                  <img
                    src={customBackdropUrl || getEraBackdropUrl(targetRealm)}
                    alt="Backdrop preview"
                    className="w-full h-full object-cover opacity-55"
                  />
                  {actorVideoUrl ? (
                    <video
                      src={actorVideoUrl}
                      autoPlay
                      loop
                      muted
                      playsInline
                      className="absolute h-[82%] max-w-[65%] object-contain rounded-xl border border-amber-400/50"
                    />
                  ) : actorImageUrl ? (
                    <img
                      src={actorImageUrl}
                      alt="Actor preview"
                      className="absolute h-[84%] max-w-[56%] object-cover rounded-full border-2 border-amber-400/60"
                    />
                  ) : null}
                  <div className="absolute bottom-2 inset-x-3 text-center text-[11px] text-slate-200 bg-[#040814]/85 py-1 px-2 rounded">
                    គំរូមុន Render — ចុចប៊ូតុងខាងឆ្វេងដើម្បីផ្សំវីដេអូភាពយន្តពិត
                  </div>
                </div>
              )}
            </div>

            {hybridPlan && (
              <div className="p-3 rounded-lg bg-[#040814] border border-slate-800 space-y-1.5 text-xs">
                <div className="font-bold text-amber-300">{hybridPlan.titleKhmer}</div>
                <p className="text-slate-300 leading-relaxed">{hybridPlan.sceneReplacementSummaryKhmer}</p>
                <div className="text-[11px] text-slate-400 font-mono">
                  Camera: {hybridPlan.cameraTrackingStyle} · VFX: {hybridPlan.lightingGrade.particleMode} ·{" "}
                  {hybridPlan.actingPreservationNoteKhmer}
                </div>
              </div>
            )}

            {hybridRenderResult && (
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() =>
                    onSendVideoToTimeline(
                      hybridRenderResult.videoUrl,
                      hybridRenderResult.durationSec,
                      hybridRenderResult.title
                    )
                  }
                  className="py-2.5 px-3 rounded-lg bg-gradient-to-r from-cyan-500 to-blue-500 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>បញ្ជូនចូល Timeline Pro</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    downloadFile(
                      hybridRenderResult.videoBlob,
                      `${hybridRenderResult.title}_${aspectRatio.replace(":", "x")}.webm`,
                      "video/webm"
                    )
                  }
                  className="py-2.5 px-3 rounded-lg bg-[#0B152C] hover:bg-[#13244A] border border-slate-700 text-cyan-200 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>ទាញយក .WebM</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* SUB-MODE B: DIRECTOR-LEVEL AGENT STORYBOARD (万兴剧厂 Platform)    */}
      {/* ================================================================= */}
      {subMode === "director_storyboard" && (
        <div className="space-y-5">
          {/* Top Input Panel */}
          <div className="bg-[#070E20] rounded-xl border border-slate-800 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
              <div>
                <h2 className="text-sm font-extrabold text-white">
                  Director-Level Agent Storyboard (Seedance 2.5 · Kling 4.0 · Hailuo 2.3)
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  រៀបចំភាសាកាមេរ៉ា សមាសភាព ពន្លឺ ទឹកមុខតួអង្គ និងភាពស៊ីគ្នាក្នុងច្រើនឈុតរហូតដល់ 3 នាទី (180s)
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-6 space-y-2">
                <label className="block text-xs font-bold text-cyan-200">
                  សាច់រឿង / ស្គ្រីបគោល (Multi-Modal Story Concept)
                </label>
                <textarea
                  rows={4}
                  value={sbConcept}
                  onChange={(e) => setSbConcept(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#040814] border border-slate-700 focus:border-cyan-400 text-sm text-white outline-none"
                  placeholder="បញ្ចូលគំនិតរឿង សកម្មភាពតួអង្គ បរិយាកាស និងអារម្មណ៍ដែលចង់បាន..."
                />
              </div>

              <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-300 mb-1">
                    រយៈពេលភាពយន្តសរុប (Seedance 2.5)
                  </label>
                  <select
                    value={sbTotalDuration}
                    onChange={(e) => setSbTotalDuration(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg bg-[#040814] border border-slate-700 text-xs font-mono tabular-nums text-white"
                  >
                    <option value={30}>30 វិនាទី (Seedance Direct)</option>
                    <option value={60}>60 វិនាទី (1 នាទី Drama)</option>
                    <option value={120}>120 វិនាទី (2 នាទី Multi-Scene)</option>
                    <option value={180}>180 វិនាទី (3 នាទី Full Short Film)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-300 mb-1">
                    ចំនួនប្លង់ Storyboard (Shots)
                  </label>
                  <select
                    value={sbShotCount}
                    onChange={(e) => setSbShotCount(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg bg-[#040814] border border-slate-700 text-xs font-mono tabular-nums text-white"
                  >
                    <option value={4}>4 ប្លង់ (Teaser)</option>
                    <option value={6}>6 ប្លង់ (Standard Sequence)</option>
                    <option value={8}>8 ប្លង់ (Drama Episode)</option>
                    <option value={10}>10 ប្លង់ (Full Director Cut)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-300 mb-1">
                    ពិភព / សម័យកាលឆាក
                  </label>
                  <select
                    value={sbEraHint}
                    onChange={(e) => setSbEraHint(e.target.value as EraRealmId)}
                    className="w-full px-3 py-2 rounded-lg bg-[#040814] border border-slate-700 text-xs text-white"
                  >
                    <option value="auto">Auto Detect តាមសាច់រឿង</option>
                    {ERA_REALM_PRESETS.map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.khmerName}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-300 mb-1">
                    រូបភាពយោងតួអង្គ/ឆាក (Visual Lock)
                  </label>
                  <label className="w-full py-2 px-3 rounded-lg bg-[#040814] hover:bg-[#0D1A36] border border-slate-700 text-xs text-cyan-200 flex items-center justify-center gap-1.5 cursor-pointer">
                    <Camera className="w-3.5 h-3.5 text-amber-300" />
                    <span className="truncate">{sbRefImgName || "បន្ថែមរូបយោង (Optional)"}</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleUploadSbReference}
                      className="hidden"
                    />
                  </label>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold text-slate-300 mb-1">
                    ភ្លេង Background ផ្ទាល់ខ្លួនសម្រាប់ Storyboard Film (Optional)
                  </label>
                  <div className="flex items-center gap-2">
                    <label className="flex-1 py-2 px-3 rounded-lg bg-[#040814] hover:bg-[#0D1A36] border border-slate-700 text-xs text-cyan-200 flex items-center justify-between cursor-pointer truncate">
                      <span className="truncate">
                        {sbMusicFile ? `🎵 ${sbMusicFile.name}` : "Upload ភ្លេង MP3/WAV (ឬគ្មានភ្លេង)"}
                      </span>
                      <Upload className="w-3.5 h-3.5 text-amber-300 shrink-0 ml-2" />
                      <input
                        type="file"
                        accept="audio/*"
                        onChange={(e) => setSbMusicFile(e.target.files?.[0] || null)}
                        className="hidden"
                      />
                    </label>
                    {sbMusicFile && (
                      <button
                        type="button"
                        onClick={() => setSbMusicFile(null)}
                        className="px-2.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 cursor-pointer"
                      >
                        ដកភ្លេង
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {sbError && (
              <div className="p-3 rounded-lg bg-rose-500/15 border border-rose-400/40 text-xs text-rose-200">
                {sbError}
              </div>
            )}

            <button
              type="button"
              onClick={handleGenerateStoryboard}
              disabled={isSbGenerating || !sbConcept.trim()}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-cyan-400 via-sky-400 to-amber-400 text-slate-950 font-extrabold text-sm flex items-center justify-center gap-2 hover:brightness-110 transition-all cursor-pointer disabled:opacity-60"
            >
              {isSbGenerating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Director Agent កំពុងរៀបចំប្លង់កាមេរ៉ា ពន្លឺ និង Storyboard...</span>
                </>
              ) : (
                <>
                  <Clapperboard className="w-4 h-4" />
                  <span>បង្កើត Director-Level Storyboard ({sbShotCount} ប្លង់ · {sbTotalDuration}s)</span>
                </>
              )}
            </button>
          </div>

          {/* Generated Storyboard Table & Actions */}
          {storyboardPlan && (
            <div className="bg-[#070E20] rounded-xl border border-slate-800 p-5 space-y-4">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-800 pb-3">
                <div>
                  <h3 className="text-base font-extrabold text-white">{storyboardPlan.titleKhmer}</h3>
                  <p className="text-xs text-slate-300 mt-0.5">{storyboardPlan.synopsisKhmer}</p>
                  <div className="text-[11px] font-mono tabular-nums text-slate-400 mt-1">
                    {storyboardPlan.aspectRatio} · {storyboardPlan.resolution} · {storyboardPlan.totalDurationSec}s total ·{" "}
                    {approvedShotsCount}/{storyboardPlan.shots.length} ប្លង់អនុម័ត ({approvedRatioPct}%)
                    {storyboardPlan._aiMeta?.resolvedEngine
                      ? ` · Engine: ${storyboardPlan._aiMeta.resolvedEngine}`
                      : ""}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleRenderStoryboardPreview}
                    disabled={isSbRendering}
                    className="px-3.5 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    {isSbRendering ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span className="font-mono tabular-nums">{sbProgress?.pct ?? 10}%</span>
                      </>
                    ) : (
                      <>
                        <Film className="w-3.5 h-3.5" />
                        <span>ផលិតវីដេអូ Storyboard Preview</span>
                      </>
                    )}
                  </button>

                  {onSendStoryboardScenes && (
                    <button
                      type="button"
                      onClick={handleSendShotsToStoryline}
                      className="px-3.5 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>បញ្ជូនឈុតចូល Storyline</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() =>
                      downloadFile(
                        JSON.stringify(storyboardPlan, null, 2),
                        `Director_Storyboard_${Date.now()}.json`,
                        "application/json"
                      )
                    }
                    className="px-3 py-2 rounded-lg bg-[#040814] hover:bg-[#0D1A36] border border-slate-700 text-xs font-bold text-slate-200 flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>JSON</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs bg-[#040814] p-3.5 rounded-lg border border-slate-800">
                <div>
                  <span className="font-bold text-cyan-300">កំណត់ចំណាំអ្នកដឹកនាំ៖ </span>
                  <span className="text-slate-300">{storyboardPlan.styleNotesKhmer}</span>
                </div>
                <div>
                  <span className="font-bold text-amber-300">Wardrobe &amp; Set Lock៖ </span>
                  <span className="text-slate-300">{storyboardPlan.consistencyBibleSummaryKhmer}</span>
                </div>
              </div>

              {sbRenderResult && (
                <div className="p-4 rounded-xl bg-[#040814] border border-cyan-400/35 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-cyan-200 flex items-center gap-1.5">
                      <Video className="w-4 h-4 text-amber-300" />
                      <span>វីដេអូ Director Storyboard ({sbRenderResult.width}×{sbRenderResult.height})</span>
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          onSendVideoToTimeline(
                            sbRenderResult.videoUrl,
                            sbRenderResult.durationSec,
                            sbRenderResult.title
                          )
                        }
                        className="px-3 py-1.5 rounded-lg bg-cyan-500 text-slate-950 text-xs font-extrabold flex items-center gap-1 cursor-pointer"
                      >
                        <Send className="w-3 h-3" />
                        <span>ដាក់ចូល Timeline Pro</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          downloadFile(
                            sbRenderResult.videoBlob,
                            `${sbRenderResult.title}.webm`,
                            "video/webm"
                          )
                        }
                        className="px-3 py-1.5 rounded-lg bg-[#081228] border border-slate-700 text-cyan-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Download className="w-3 h-3" />
                        <span>ទាញយក .WebM</span>
                      </button>
                    </div>
                  </div>
                  <video
                    src={sbRenderResult.videoUrl}
                    controls
                    autoPlay
                    loop
                    className="w-full max-h-[360px] rounded-lg bg-black object-contain"
                  />
                </div>
              )}

              {/* Shot Cards Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {storyboardPlan.shots.map((shot) => {
                  const charObj = CHARACTERS.find((c) => c.id === shot.characterId);
                  return (
                    <div
                      key={shot.id}
                      className={`p-3.5 rounded-xl border space-y-2.5 ${
                        shot.approved
                          ? "bg-[#040814] border-cyan-400/35"
                          : "bg-[#040814]/50 border-slate-800 opacity-70"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs font-mono tabular-nums">
                          <span className="font-extrabold text-amber-300">
                            SHOT {String(shot.shotNumber).padStart(2, "0")}
                          </span>
                          <span className="text-slate-500">·</span>
                          <span className="font-bold text-cyan-300">{shot.shotSize}</span>
                          <span className="text-slate-500">·</span>
                          <span className="text-slate-300">{shot.durationSec}s</span>
                          <span className="text-slate-500">·</span>
                          <span className="font-sans font-bold text-white">
                            {charObj?.khmerName || shot.characterId}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => updateShotField(shot.id, { approved: !shot.approved })}
                          className={`px-2 py-1 rounded text-[11px] font-bold border flex items-center gap-1 cursor-pointer ${
                            shot.approved
                              ? "bg-emerald-500/20 border-emerald-400/50 text-emerald-200"
                              : "bg-slate-900 border-slate-700 text-slate-400"
                          }`}
                        >
                          <Check className="w-3 h-3" />
                          <span>{shot.approved ? "អនុម័តប្រើ" : "ផ្អាក"}</span>
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                        <div>
                          <span className="text-slate-400 block mb-0.5">ភាសាកាមេរ៉ា (Camera)</span>
                          <input
                            type="text"
                            value={shot.cameraLanguage}
                            onChange={(e) =>
                              updateShotField(shot.id, { cameraLanguage: e.target.value })
                            }
                            className="w-full px-2.5 py-1.5 rounded bg-[#081228] border border-slate-800 text-cyan-100 text-[11px]"
                          />
                        </div>
                        <div>
                          <span className="text-slate-400 block mb-0.5">ពន្លឺ &amp; ពណ៌ (Lighting)</span>
                          <input
                            type="text"
                            value={shot.lightingSetup}
                            onChange={(e) =>
                              updateShotField(shot.id, { lightingSetup: e.target.value })
                            }
                            className="w-full px-2.5 py-1.5 rounded bg-[#081228] border border-slate-800 text-amber-100 text-[11px]"
                          />
                        </div>
                      </div>

                      <div className="text-[11px] text-slate-300 space-y-1">
                        <div>
                          <span className="text-pink-300 font-semibold">ទឹកមុខ (Hailuo 2.3): </span>
                          {shot.microExpressionCue}
                        </div>
                        <div>
                          <span className="text-cyan-300 font-semibold">ចលនារាងកាយ: </span>
                          {shot.bodyMovementCue}
                        </div>
                      </div>

                      <div>
                        <span className="text-[11px] text-slate-400 block mb-0.5">
                          ពាក្យនិយាយ / សកម្មភាពខ្មែរ
                        </span>
                        <textarea
                          rows={2}
                          value={shot.dialogueOrActionKhmer}
                          onChange={(e) =>
                            updateShotField(shot.id, { dialogueOrActionKhmer: e.target.value })
                          }
                          className="w-full px-2.5 py-1.5 rounded bg-[#081228] border border-slate-800 text-xs text-white"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
