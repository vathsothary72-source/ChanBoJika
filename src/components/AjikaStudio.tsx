import React, { useState } from "react";
import {
  AiEngineId,
  AjikaArtStyle,
  AjikaFilmProject,
  AjikaLightingMode,
  AjikaOutputLanguage,
  AjikaQualityMode,
  AjikaSceneItem,
  BrandConfig,
  EraRealmId,
  HybridCinemaAspect,
  Scene
} from "../types";
import { AiEngineSelector } from "./AiEngineSelector";
import { getStoredAiEngine, setStoredAiEngine } from "../utils/aiRegistry";
import {
  AJIKA_LANGUAGE_OPTIONS,
  assembleAjikaFinalFilm,
  buildAjikaSrtContent,
  generateAjikaSceneKeyframe,
  renderAjikaSceneClip,
  requestAjikaBreakdown,
  synthesizeAjikaSceneVoiceover
} from "../utils/ajikaStudioEngine";
import { CHARACTERS } from "../data/characters";
import { fileToOptimizedDataUrl } from "../utils/talkingObjectGenerator";
import { downloadFile } from "../utils/audio";
import {
  Check,
  Clapperboard,
  Download,
  FileText,
  Film,
  Image as ImageIcon,
  Layers,
  Loader2,
  Mic,
  RefreshCw,
  Send,
  Sparkles,
  Upload,
  Video,
  Wand2,
  X
} from "lucide-react";

interface AjikaStudioProps {
  brandConfig: BrandConfig;
  selectedAiEngine?: AiEngineId;
  onChangeAiEngine?: (engine: AiEngineId) => void;
  onSendVideoToTimeline: (videoUrl: string, durationSec: number, title: string) => void;
  onSendScenesToStoryline?: (
    scenes: Scene[],
    title?: string,
    synopsis?: string,
    eraRealm?: EraRealmId
  ) => void;
}

const ART_STYLES: Array<{ id: AjikaArtStyle; label: string; desc: string }> = [
  { id: "cinematic", label: "បែបភាពយន្ត (Cinematic)", desc: "ពន្លឺ 35mm, Teal-Amber & Anamorphic" },
  { id: "realistic", label: "ភាពពិត (Photorealistic)", desc: "ពន្លឺធម្មជាតិ និងរូបភាពស្បែក-ផ្ទៃពិត" },
  { id: "anime", label: "អានីមេ (Anime)", desc: "បន្ទាត់គំនូរជប៉ុន & ពណ៌ស្រស់ភ្លឺ" },
  { id: "cartoon", label: "គំនូរជីវចល (3D Cartoon)", desc: "ស្ទីល Pixar 3D កក់ក្តៅ & រស់រវើក" }
];

const LIGHTING_MODES: Array<{ id: AjikaLightingMode; label: string }> = [
  { id: "auto", label: "Auto តាមសាច់រឿង" },
  { id: "golden_hour", label: "ពន្លឺថ្ងៃលិចមាស (Golden Hour)" },
  { id: "neon_night", label: "រាត្រីភ្លើង Neon (Cyber Night)" },
  { id: "misty_dawn", label: "ព្រឹកព្រហាមអ័ព្ទ (Misty Dawn)" },
  { id: "dramatic_chiaroscuro", label: "ពន្លឺកុនកម្រិតខ្ពស់ (Dramatic)" },
  { id: "celestial_glow", label: "ពន្លឺទិព្វឋានសួគ៌ (Celestial)" }
];

export const AjikaStudio: React.FC<AjikaStudioProps> = ({
  brandConfig,
  selectedAiEngine,
  onChangeAiEngine,
  onSendVideoToTimeline,
  onSendScenesToStoryline
}) => {
  const [localEngine, setLocalEngine] = useState<AiEngineId>(() => getStoredAiEngine());
  const activeEngine = selectedAiEngine ?? localEngine;
  const handleEngineChange = (next: AiEngineId) => {
    setStoredAiEngine(next);
    setLocalEngine(next);
    onChangeAiEngine?.(next);
  };

  // Input & Director Configurations
  const [storyInput, setStoryInput] = useState<string>("");
  const [artStyle, setArtStyle] = useState<AjikaArtStyle>("cinematic");
  const [outputLanguage, setOutputLanguage] = useState<AjikaOutputLanguage>("km");
  const [lightingMode, setLightingMode] = useState<AjikaLightingMode>("auto");
  const [qualityMode, setQualityMode] = useState<AjikaQualityMode>("high");
  const [aspectRatio, setAspectRatio] = useState<HybridCinemaAspect>("16:9");
  const [sceneCount, setSceneCount] = useState<number>(5);
  const [customMusicFile, setCustomMusicFile] = useState<File | null>(null);
  const [showSubtitles, setShowSubtitles] = useState<boolean>(true);
  const [charRefUrl, setCharRefUrl] = useState<string>("");
  const [charRefName, setCharRefName] = useState<string>("");

  // 5-Step Pipeline State
  const [project, setProject] = useState<AjikaFilmProject | null>(null);
  const [activeStepIndex, setActiveStepIndex] = useState<number>(0); // 0=idle, 1..5 active/completed
  const [isPipelineRunning, setIsPipelineRunning] = useState<boolean>(false);
  const [pipelineStatusMsg, setPipelineStatusMsg] = useState<string>("");
  const [pipelinePct, setPipelinePct] = useState<number>(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busySceneId, setBusySceneId] = useState<string | null>(null);

  const [finalMovie, setFinalMovie] = useState<{
    videoUrl: string;
    videoBlob: Blob;
    totalDurationSec: number;
    width: number;
    height: number;
  } | null>(null);

  const handleUploadCharRef = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCharRefName(file.name);
    try {
      const { dataUrl } = await fileToOptimizedDataUrl(file, 960);
      setCharRefUrl(dataUrl);
    } catch {
      setCharRefUrl(URL.createObjectURL(file));
    }
  };

  const updateScene = (sceneId: string, patch: Partial<AjikaSceneItem>) => {
    setProject((prev) =>
      prev
        ? {
            ...prev,
            scenes: prev.scenes.map((s) => (s.id === sceneId ? { ...s, ...patch } : s))
          }
        : null
    );
  };

  const runStep1Breakdown = async (): Promise<AjikaFilmProject> => {
    setActiveStepIndex(1);
    setPipelinePct(12);
    setPipelineStatusMsg("ជំហាន ១/៥៖ កំពុងបំបែករឿងទៅជាឆាកស៊ីនេម៉ា & តួអង្គ...");
    const breakdown = await requestAjikaBreakdown({
      storyInput,
      artStyle,
      outputLanguage,
      lightingMode,
      sceneCount,
      qualityMode,
      selectedModel: activeEngine
    });
    setProject(breakdown);
    setFinalMovie(null);
    return breakdown;
  };

  const runStep2Keyframes = async (targetProj: AjikaFilmProject): Promise<AjikaFilmProject> => {
    setActiveStepIndex(2);
    const updatedScenes: AjikaSceneItem[] = [];
    for (let i = 0; i < targetProj.scenes.length; i++) {
      const sc = targetProj.scenes[i];
      setPipelinePct(22 + Math.round(((i + 1) / targetProj.scenes.length) * 16));
      setPipelineStatusMsg(
        `ជំហាន ២/៥៖ កំពុងបង្កើតរូបភាពស្នូលឆាក ${i + 1}/${targetProj.scenes.length} (${artStyle})...`
      );
      const keyframeUrl = await generateAjikaSceneKeyframe({
        project: targetProj,
        scene: sc,
        aspectRatio,
        qualityMode,
        lightingMode,
        customCharacterRefUrl: charRefUrl || undefined
      });
      updatedScenes.push({ ...sc, keyframeUrl });
    }
    const nextProj = { ...targetProj, scenes: updatedScenes };
    setProject(nextProj);
    return nextProj;
  };

  const runStep3SceneClips = async (targetProj: AjikaFilmProject): Promise<AjikaFilmProject> => {
    setActiveStepIndex(3);
    const updatedScenes: AjikaSceneItem[] = [];
    for (let i = 0; i < targetProj.scenes.length; i++) {
      const sc = targetProj.scenes[i];
      setPipelinePct(40 + Math.round(((i + 1) / targetProj.scenes.length) * 22));
      setPipelineStatusMsg(
        `ជំហាន ៣/៥៖ កំពុងបង្កើតក្លីបវីដេអូ AI ឆាក ${i + 1}/${targetProj.scenes.length}...`
      );
      const { videoUrl, videoBlob } = await renderAjikaSceneClip({
        scene: sc,
        artStyle: targetProj.artStyle,
        aspectRatio,
        qualityMode,
        brandConfig
      });
      updatedScenes.push({ ...sc, clipVideoUrl: videoUrl, clipVideoBlob: videoBlob });
    }
    const nextProj = { ...targetProj, scenes: updatedScenes };
    setProject(nextProj);
    return nextProj;
  };

  const runStep4Voiceovers = async (targetProj: AjikaFilmProject): Promise<AjikaFilmProject> => {
    setActiveStepIndex(4);
    const updatedScenes: AjikaSceneItem[] = [];
    for (let i = 0; i < targetProj.scenes.length; i++) {
      const sc = targetProj.scenes[i];
      setPipelinePct(64 + Math.round(((i + 1) / targetProj.scenes.length) * 16));
      setPipelineStatusMsg(
        `ជំហាន ៤/៥៖ កំពុងបន្ថែមសំឡេងរៀបរាប់ (${outputLanguage.toUpperCase()}) ឆាក ${i + 1}/${targetProj.scenes.length}...`
      );
      const { audioUrl, audioBlob, durationSec } = await synthesizeAjikaSceneVoiceover({
        scene: sc,
        outputLanguage: targetProj.outputLanguage
      });
      updatedScenes.push({
        ...sc,
        voiceoverAudioUrl: audioUrl,
        voiceoverAudioBlob: audioBlob,
        voiceoverDurationSec: durationSec,
        durationSec
      });
    }
    const nextProj = { ...targetProj, scenes: updatedScenes };
    setProject(nextProj);
    return nextProj;
  };

  const runStep5Assemble = async (targetProj: AjikaFilmProject) => {
    setActiveStepIndex(5);
    setPipelineStatusMsg("ជំហាន ៥/៥៖ កំពុងផ្គុំឆាក សំឡេង និងតួអង្គចូលជាភាពយន្តបញ្ចប់...");
    const assembled = await assembleAjikaFinalFilm({
      project: targetProj,
      aspectRatio,
      qualityMode,
      brandConfig,
      showSubtitles,
      customMusicFile,
      onProgress: (pct, msg) => {
        setPipelinePct(80 + Math.round(pct * 0.2));
        setPipelineStatusMsg(`ជំហាន ៥/៥៖ ${msg}`);
      }
    });
    setFinalMovie(assembled);
    setPipelinePct(100);
    setPipelineStatusMsg("បានបញ្ចប់លំហូរការងារទាំង ៥ ជំហានដោយជោគជ័យ!");
  };

  // Full 5-Step Automatic Pipeline
  const handleRunFull5StepPipeline = async () => {
    if (isPipelineRunning || !storyInput.trim()) return;
    setIsPipelineRunning(true);
    setErrorMsg(null);
    setFinalMovie(null);

    try {
      const p1 = await runStep1Breakdown();
      const p2 = await runStep2Keyframes(p1);
      const p3 = await runStep3SceneClips(p2);
      const p4 = await runStep4Voiceovers(p3);
      await runStep5Assemble(p4);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : "ដំណើរការ ៥ ជំហានមានបញ្ហា សូមព្យាយាមម្តងទៀត"
      );
    } finally {
      setIsPipelineRunning(false);
    }
  };

  // Step 1 only (for manual director adjustments before Steps 2-5)
  const handleRunBreakdownOnly = async () => {
    if (isPipelineRunning || !storyInput.trim()) return;
    setIsPipelineRunning(true);
    setErrorMsg(null);
    try {
      const p1 = await runStep1Breakdown();
      await runStep2Keyframes(p1);
      setPipelinePct(38);
      setPipelineStatusMsg("រួចរាល់ជំហាន ១ & ២ — អ្នកអាចកែសម្រួលឈុត រួចចុចបន្តជំហាន ៣–៥!");
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "បំបែកឆាកមិនបានជោគជ័យ");
    } finally {
      setIsPipelineRunning(false);
    }
  };

  // Finish remaining steps 3-5 from edited project
  const handleRunSteps3To5 = async () => {
    if (!project || isPipelineRunning) return;
    setIsPipelineRunning(true);
    setErrorMsg(null);
    try {
      let cur = project;
      if (cur.scenes.some((s) => !s.keyframeUrl)) {
        cur = await runStep2Keyframes(cur);
      }
      cur = await runStep3SceneClips(cur);
      cur = await runStep4Voiceovers(cur);
      await runStep5Assemble(cur);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "មានបញ្ហាក្នុងការផលិតវីដេអូ");
    } finally {
      setIsPipelineRunning(false);
    }
  };

  const handleRegenerateSingleKeyframe = async (sc: AjikaSceneItem) => {
    if (!project) return;
    setBusySceneId(sc.id);
    try {
      const kf = await generateAjikaSceneKeyframe({
        project,
        scene: sc,
        aspectRatio,
        qualityMode,
        lightingMode,
        customCharacterRefUrl: charRefUrl || undefined
      });
      updateScene(sc.id, { keyframeUrl: kf });
    } finally {
      setBusySceneId(null);
    }
  };

  const handleUploadCustomSceneKeyframe = async (
    sceneId: string,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const { dataUrl } = await fileToOptimizedDataUrl(file, 1280);
      updateScene(sceneId, { keyframeUrl: dataUrl });
    } catch {
      updateScene(sceneId, { keyframeUrl: URL.createObjectURL(file) });
    }
  };

  const handleRegenerateSingleVoice = async (sc: AjikaSceneItem) => {
    if (!project) return;
    setBusySceneId(sc.id);
    try {
      const { audioUrl, audioBlob, durationSec } = await synthesizeAjikaSceneVoiceover({
        scene: sc,
        outputLanguage: project.outputLanguage
      });
      updateScene(sc.id, {
        voiceoverAudioUrl: audioUrl,
        voiceoverAudioBlob: audioBlob,
        voiceoverDurationSec: durationSec,
        durationSec
      });
    } finally {
      setBusySceneId(null);
    }
  };

  const handleRegenerateSingleClip = async (sc: AjikaSceneItem) => {
    if (!project || !sc.keyframeUrl) return;
    setBusySceneId(sc.id);
    try {
      const { videoUrl, videoBlob } = await renderAjikaSceneClip({
        scene: sc,
        artStyle: project.artStyle,
        aspectRatio,
        qualityMode,
        brandConfig
      });
      updateScene(sc.id, { clipVideoUrl: videoUrl, clipVideoBlob: videoBlob });
    } finally {
      setBusySceneId(null);
    }
  };

  const handleRunStep5Only = async () => {
    if (!project || isPipelineRunning) return;
    setIsPipelineRunning(true);
    setErrorMsg(null);
    try {
      let cur = project;
      if (cur.scenes.some((s) => !s.keyframeUrl)) {
        cur = await runStep2Keyframes(cur);
      }
      if (cur.scenes.some((s) => !s.voiceoverAudioUrl)) {
        cur = await runStep4Voiceovers(cur);
      }
      await runStep5Assemble(cur);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "ផ្គុំភាពយន្តបញ្ចប់មិនបានជោគជ័យ");
    } finally {
      setIsPipelineRunning(false);
    }
  };

  const handleDownloadSrt = () => {
    if (!project) return;
    const srtText = buildAjikaSrtContent(project);
    const blob = new Blob([srtText], { type: "text/plain;charset=utf-8" });
    downloadFile(
      blob,
      `${(project.title || "AJIKA_Subtitles").replace(/\s+/g, "_")}.srt`,
      "text/plain"
    );
  };

  const handleExportToStoryline = () => {
    if (!project || !onSendScenesToStoryline) return;
    const mapped: Scene[] = project.scenes.map((sc, idx) => ({
      id: `ajika-sl-${Date.now()}-${idx}`,
      characterId: sc.characterId || "narrator",
      emotion: sc.timeOfDay || "ធម្មជាតិ",
      text: sc.narrationVoiceoverText,
      videoDirectorNote: `${sc.compositionFraming} · ${sc.lightingSetup}`
    }));
    onSendScenesToStoryline(mapped, project.title, project.logline, project.eraRealm);
  };

  const stepsMeta = [
    { num: 1, title: "បំបែករឿងជាឆាក", sub: "Scene Breakdown" },
    { num: 2, title: "រូបភាពស្នូលឆាក", sub: "Keyframe Art" },
    { num: 3, title: "ក្លីបវីដេអូ AI", sub: "Scene Video Clips" },
    { num: 4, title: "សំឡេងរៀបរាប់", sub: "Multi-Lang Voice" },
    { num: 5, title: "ផ្គុំជាភាពយន្ត", sub: "Final Assembly" }
  ];

  const hasAllKeyframes = !!project && project.scenes.every((s) => !!s.keyframeUrl);
  const hasAllClips = !!project && project.scenes.every((s) => !!s.clipVideoUrl);
  const hasAllVoices = !!project && project.scenes.every((s) => !!s.voiceoverAudioUrl);

  return (
    <div className="space-y-6">
      {/* Studio Top Bar */}
      <section className="bg-[#070E20] rounded-2xl border border-cyan-400/25 p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-400 to-cyan-400 text-slate-950 flex items-center justify-center shrink-0">
              <Clapperboard className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base md:text-lg font-extrabold text-white tracking-wide">
                AJIKA AI – Studio (លំហូរផលិតភាពយន្ត AI ៥ ជំហានពេញលេញ)
              </h1>
              <p className="text-xs text-slate-300 mt-0.5">
                បញ្ចូលរឿង ឬគំនិតជាភាសាណាក៏បាន · គ្រប់គ្រងស្ទីល ពន្លឺ សមាសភាព និងរក្សាភាពស៊ីគ្នាតួអង្គពីដើមដល់ចប់
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <AiEngineSelector
              value={activeEngine}
              onChange={handleEngineChange}
              taskHint="ajika_breakdown"
              compact
            />

            <div className="flex items-center bg-[#040814] rounded-lg border border-slate-800 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setQualityMode("fast")}
                className={`px-2.5 py-1 rounded-md font-bold cursor-pointer ${
                  qualityMode === "fast"
                    ? "bg-cyan-400 text-slate-950"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                បង្កើតលឿន
              </button>
              <button
                type="button"
                onClick={() => setQualityMode("high")}
                className={`px-2.5 py-1 rounded-md font-bold cursor-pointer ${
                  qualityMode === "high"
                    ? "bg-amber-400 text-slate-950"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                គុណភាពខ្ពស់ HD
              </button>
            </div>
          </div>
        </div>

        {/* 5-Step Progress Indicator */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-2 border-t border-slate-800">
          {stepsMeta.map((st) => {
            const done =
              (st.num === 1 && !!project) ||
              (st.num === 2 && hasAllKeyframes) ||
              (st.num === 3 && hasAllClips) ||
              (st.num === 4 && hasAllVoices) ||
              (st.num === 5 && !!finalMovie);
            const active = isPipelineRunning && activeStepIndex === st.num;

            return (
              <div
                key={st.num}
                className={`p-2.5 rounded-xl border text-left transition-colors ${
                  active
                    ? "bg-cyan-500/15 border-cyan-400 text-white"
                    : done
                      ? "bg-emerald-500/10 border-emerald-400/40 text-emerald-100"
                      : "bg-[#040814] border-slate-800 text-slate-400"
                }`}
              >
                <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
                  <span className="font-bold text-amber-300">STEP 0{st.num}</span>
                  {active ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-cyan-300" />
                  ) : done ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : null}
                </div>
                <div className="text-xs font-extrabold mt-0.5 truncate">{st.title}</div>
                <div className="text-[10px] opacity-75 truncate">{st.sub}</div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Main Input & Director Controls */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 bg-[#070E20] rounded-2xl border border-slate-800 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="ajika-story-input" className="text-xs font-extrabold text-cyan-200">
              ១. បញ្ចូលសាច់រឿង ឬគំនិត (Short Prompt ឬសាច់រឿងវែង — ភាសាណាក៏បាន)
            </label>
          </div>

          <textarea
            id="ajika-story-input"
            rows={5}
            value={storyInput}
            onChange={(e) => setStoryInput(e.target.value)}
            placeholder="សរសេរប្រយោគខ្លី ឬ Copy សាច់រឿងពេញជាភាសាខ្មែរ អង់គ្លេស ចិន ថៃ..."
            className="w-full px-3.5 py-3 rounded-xl bg-[#040814] border border-slate-700 focus:border-cyan-400 text-sm text-white outline-none leading-relaxed"
          />

          {/* Art Direction Grid */}
          <div>
            <div className="text-xs font-bold text-slate-200 mb-2">
              ២. ជ្រើសរើសទិសដៅសិល្បៈ (Art Direction)
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {ART_STYLES.map((style) => (
                <button
                  key={style.id}
                  type="button"
                  onClick={() => setArtStyle(style.id)}
                  className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                    artStyle === style.id
                      ? "bg-amber-400/15 border-amber-400 text-white"
                      : "bg-[#040814] border-slate-800 text-slate-300 hover:border-cyan-400/40"
                  }`}
                >
                  <div className="text-xs font-extrabold">{style.label}</div>
                  <div className="text-[10px] text-slate-400 mt-0.5 leading-[1.75]">{style.desc}</div>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column: Language, Lighting, Continuity & Run Controls */}
        <div className="lg:col-span-5 bg-[#070E20] rounded-2xl border border-slate-800 p-5 space-y-4">
          <div className="text-xs font-extrabold text-amber-300">
            ៣. ការគ្រប់គ្រងបែបអ្នកដឹកនាំ &amp; ភាសាលទ្ធផល
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-300 mb-1">
                ភាសាលទ្ធផល (សំឡេង &amp; អត្ថបទ)
              </label>
              <select
                value={outputLanguage}
                onChange={(e) => setOutputLanguage(e.target.value as AjikaOutputLanguage)}
                className="w-full px-3 py-2 rounded-lg bg-[#040814] border border-slate-700 text-xs text-white"
              >
                {AJIKA_LANGUAGE_OPTIONS.map((lang) => (
                  <option key={lang.id} value={lang.id}>
                    {lang.nativeLabel}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-300 mb-1">
                ពន្លឺភាពយន្ត (Director Lighting)
              </label>
              <select
                value={lightingMode}
                onChange={(e) => setLightingMode(e.target.value as AjikaLightingMode)}
                className="w-full px-3 py-2 rounded-lg bg-[#040814] border border-slate-700 text-xs text-white"
              >
                {LIGHTING_MODES.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-300 mb-1">
                ចំនួនឆាក (Scenes)
              </label>
              <select
                value={sceneCount}
                onChange={(e) => setSceneCount(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg bg-[#040814] border border-slate-700 text-xs font-mono tabular-nums text-white"
              >
                <option value={3}>3 ឆាក (ខ្លីរហ័ស)</option>
                <option value={4}>4 ឆាក</option>
                <option value={5}>5 ឆាក (ស្តង់ដារ 5-Step)</option>
                <option value={6}>6 ឆាក (រឿងវែង)</option>
                <option value={8}>8 ឆាក (ភាពយន្តពេញ)</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-300 mb-1">
                ទំហំអេក្រង់ (Aspect)
              </label>
              <select
                value={aspectRatio}
                onChange={(e) => setAspectRatio(e.target.value as HybridCinemaAspect)}
                className="w-full px-3 py-2 rounded-lg bg-[#040814] border border-slate-700 text-xs font-mono tabular-nums text-white"
              >
                <option value="16:9">16:9 Cinema HD</option>
                <option value="21:9">21:9 Anamorphic</option>
                <option value="9:16">9:16 Vertical Reels</option>
              </select>
            </div>
            <div className="col-span-2">
              <label className="block text-[11px] font-bold text-slate-300 mb-1">
                ភ្លេង Background ផ្ទាល់ខ្លួន (Real MP3/WAV + Auto-Ducking)
              </label>
              <div className="flex items-center gap-2">
                <label className="flex-1 px-3 py-2 rounded-lg bg-[#040814] hover:bg-[#0D1A36] border border-slate-700 text-xs text-cyan-200 flex items-center justify-between cursor-pointer truncate">
                  <span className="truncate">
                    {customMusicFile
                      ? `🎵 ${customMusicFile.name}`
                      : "Upload ភ្លេង MP3 / WAV (ឬទុកទទេសម្រាប់ Voiceover សុទ្ធ)"}
                  </span>
                  <Upload className="w-3.5 h-3.5 text-amber-300 shrink-0 ml-2" />
                  <input
                    type="file"
                    accept="audio/*"
                    onChange={(e) => setCustomMusicFile(e.target.files?.[0] || null)}
                    className="hidden"
                  />
                </label>
                {customMusicFile && (
                  <button
                    type="button"
                    onClick={() => setCustomMusicFile(null)}
                    className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                    title="ដកភ្លេងចេញ"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Character Reference Consistency Lock */}
          <div className="p-3 rounded-xl bg-[#040814] border border-slate-800 flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              {charRefUrl && (
                <img
                  src={charRefUrl}
                  alt="Character ref"
                  className="w-9 h-9 rounded-lg object-cover border border-cyan-400/50 shrink-0"
                />
              )}
              <div className="min-w-0">
                <div className="text-[11px] font-bold text-white">
                  រូបតួអង្គយោង (Character Consistency Lock)
                </div>
                <div className="text-[10px] text-slate-400 truncate">
                  {charRefName || "Auto Cast តាមសាច់រឿង (ឬ Upload រូបតួអង្គផ្ទាល់ខ្លួន)"}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {charRefUrl && (
                <button
                  type="button"
                  title="លុបរូបតួអង្គយោង"
                  onClick={() => {
                    setCharRefUrl("");
                    setCharRefName("");
                  }}
                  className="p-1.5 rounded-lg bg-slate-900 hover:bg-rose-500/20 border border-slate-700 text-slate-300 hover:text-rose-200 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
              <label className="px-3 py-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/40 text-[11px] font-bold text-cyan-200 cursor-pointer shrink-0">
                <span>{charRefUrl ? "ប្តូររូប" : "Upload រូប"}</span>
                <input type="file" accept="image/*" onChange={handleUploadCharRef} className="hidden" />
              </label>
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={showSubtitles}
              onChange={(e) => setShowSubtitles(e.target.checked)}
              className="accent-cyan-400"
            />
            <span>បង្ហាញអក្សររត់ (Subtitles) ជាភាសាដែលបានជ្រើសលើវីដេអូ</span>
          </label>

          {errorMsg && (
            <div className="p-3 rounded-lg bg-rose-500/15 border border-rose-400/40 text-xs text-rose-200">
              {errorMsg}
            </div>
          )}

          {pipelineStatusMsg && (
            <div className="space-y-1.5 bg-[#040814] p-3 rounded-xl border border-cyan-400/30">
              <div className="flex items-center justify-between text-xs">
                <span className="text-cyan-200 font-semibold truncate">{pipelineStatusMsg}</span>
                <span className="font-mono tabular-nums font-bold text-amber-300 ml-2">
                  {pipelinePct}%
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-slate-900 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-cyan-400 to-amber-400 transition-all duration-300"
                  style={{ width: `${pipelinePct}%` }}
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleRunFull5StepPipeline}
              disabled={isPipelineRunning || !storyInput.trim()}
              className="sm:col-span-2 py-3 rounded-xl bg-gradient-to-r from-amber-400 via-cyan-400 to-sky-400 text-slate-950 font-extrabold text-sm flex items-center justify-center gap-2 hover:brightness-110 cursor-pointer disabled:opacity-60"
            >
              {isPipelineRunning ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>កំពុងដំណើរការលំហូរ ៥ ជំហាន...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>ដំណើរការ ៥ ជំហានស្វ័យប្រវត្តិ (បង្កើតភាពយន្តពេញ)</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleRunBreakdownOnly}
              disabled={isPipelineRunning || !storyInput.trim()}
              className="py-2.5 px-3 rounded-xl bg-[#040814] hover:bg-[#0D1A36] border border-slate-700 text-xs font-bold text-cyan-200 flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>បំបែកឆាក &amp; រូបភាពសិន (១-២)</span>
            </button>

            <button
              type="button"
              onClick={handleRunSteps3To5}
              disabled={isPipelineRunning || !project}
              className="py-2.5 px-3 rounded-xl bg-[#040814] hover:bg-[#0D1A36] border border-amber-400/40 text-xs font-bold text-amber-200 flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Film className="w-3.5 h-3.5" />
              <span>ផលិតវីដេអូ &amp; ផ្គុំបញ្ចប់ (៣-៥)</span>
            </button>

            {project && (
              <button
                type="button"
                onClick={handleRunStep5Only}
                disabled={isPipelineRunning || !project}
                className="sm:col-span-2 py-2 px-3 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/40 text-xs font-bold text-emerald-200 flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>ផ្គុំភាពយន្តបញ្ចប់ឡើងវិញ (Step 5 Re-assemble)</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Step 5 Final Assembled Movie Showcase */}
      {finalMovie && (
        <section className="bg-[#070E20] rounded-2xl border border-amber-400/40 p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-3">
            <div>
              <h2 className="text-base font-extrabold text-white flex items-center gap-2">
                <Film className="w-4 h-4 text-amber-300" />
                <span>{project?.title || "AJIKA AI Final Film"}</span>
              </h2>
              <div className="text-xs font-mono tabular-nums text-slate-400 mt-0.5">
                {finalMovie.width}×{finalMovie.height} · {finalMovie.totalDurationSec.toFixed(1)}s ·{" "}
                {project?.scenes.length || 0} ឆាកស៊ីគ្នា · {outputLanguage.toUpperCase()} Voiceover
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  onSendVideoToTimeline(
                    finalMovie.videoUrl,
                    finalMovie.totalDurationSec,
                    project?.title || "AJIKA_AI_Movie"
                  )
                }
                className="px-3.5 py-2 rounded-lg bg-gradient-to-r from-cyan-500 to-blue-500 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>បញ្ជូនចូល Timeline Pro</span>
              </button>

              {onSendScenesToStoryline && (
                <button
                  type="button"
                  onClick={handleExportToStoryline}
                  className="px-3.5 py-2 rounded-lg bg-[#040814] hover:bg-[#0D1A36] border border-slate-700 text-cyan-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Wand2 className="w-3.5 h-3.5" />
                  <span>បញ្ជូនឈុតចូល Storyline</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleDownloadSrt}
                className="px-3.5 py-2 rounded-lg bg-[#040814] hover:bg-[#0D1A36] border border-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5 text-cyan-300" />
                <span>ទាញយក .SRT</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  downloadFile(
                    finalMovie.videoBlob,
                    `${(project?.title || "AJIKA_Movie").replace(/\s+/g, "_")}.webm`,
                    "video/webm"
                  )
                }
                className="px-3.5 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>ទាញយកភាពយន្ត (.WebM)</span>
              </button>
            </div>
          </div>

          <div className="studio-media-stage rounded-xl bg-black border border-slate-800 overflow-hidden flex items-center justify-center">
            <video
              key={finalMovie.videoUrl}
              src={finalMovie.videoUrl}
              controls
              autoPlay
              playsInline
              className="w-full max-h-[460px] object-contain"
            />
          </div>
        </section>
      )}

      {/* Steps 1–4 Scene Breakdown & Per-Scene Inspection Grid */}
      {project && (
        <section className="bg-[#070E20] rounded-2xl border border-slate-800 p-5 space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 border-b border-slate-800 pb-3">
            <div>
              <h2 className="text-sm font-extrabold text-white">{project.title}</h2>
              <p className="text-xs text-slate-300 mt-0.5">{project.logline}</p>
            </div>
            <div className="text-[11px] font-mono text-slate-400">
              {project._aiMeta?.resolvedEngine ? `${project._aiMeta.resolvedEngine} · ` : ""}
              {project.artStyle.toUpperCase()} · {project.outputLanguage.toUpperCase()} ·{" "}
              {project.scenes.length} Scenes
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs bg-[#040814] p-3.5 rounded-xl border border-slate-800">
            <div>
              <span className="font-bold text-cyan-300">Character Continuity: </span>
              <span className="text-slate-300">{project.characterContinuityBible}</span>
            </div>
            <div>
              <span className="font-bold text-amber-300">Set &amp; Style Consistency: </span>
              <span className="text-slate-300">{project.globalSetConsistencyNote}</span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {project.scenes.map((sc) => {
              const isBusy = busySceneId === sc.id;
              return (
                <div
                  key={sc.id}
                  className="bg-[#040814] rounded-xl border border-slate-800 p-3.5 space-y-3 flex flex-col justify-between"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono tabular-nums font-extrabold text-amber-300">
                        SCENE {String(sc.sceneNumber).padStart(2, "0")} · {sc.durationSec.toFixed(1)}s
                      </span>
                      <span className="text-[11px] text-cyan-300 font-semibold truncate">
                        {sc.characterNameDisplay}
                      </span>
                    </div>

                    {/* Visual Monitor: Shows Clip Video if available, else Keyframe Image */}
                    <div className="aspect-video rounded-lg bg-[#081228] border border-slate-800 overflow-hidden relative flex items-center justify-center">
                      {sc.clipVideoUrl ? (
                        <video
                          src={sc.clipVideoUrl}
                          controls
                          loop
                          playsInline
                          className="w-full h-full object-cover"
                        />
                      ) : sc.keyframeUrl ? (
                        <img
                          src={sc.keyframeUrl}
                          alt={sc.title}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="text-[11px] text-slate-500 flex flex-col items-center gap-1">
                          <ImageIcon className="w-6 h-6 opacity-40" />
                          <span>រង់ចាំរូបភាពស្នូល</span>
                        </div>
                      )}
                    </div>

                    <div className="text-xs font-bold text-white truncate">{sc.title}</div>
                    <div className="text-[11px] text-slate-400">
                      {sc.compositionFraming} · {sc.lightingSetup}
                    </div>

                    <div className="grid grid-cols-2 gap-1.5">
                      <select
                        value={sc.cameraMovement}
                        onChange={(e) =>
                          updateScene(sc.id, {
                            cameraMovement: e.target.value as AjikaSceneItem["cameraMovement"]
                          })
                        }
                        aria-label="Camera movement"
                        className="px-2 py-1 rounded bg-[#081228] border border-slate-800 text-[10px] text-cyan-200"
                      >
                        <option value="dolly_in">Cam: Dolly In</option>
                        <option value="pan_left">Cam: Pan Left</option>
                        <option value="pan_right">Cam: Pan Right</option>
                        <option value="crane_up">Cam: Crane Up</option>
                        <option value="handheld_track">Cam: Handheld</option>
                      </select>

                      <select
                        value={sc.characterId}
                        onChange={(e) => {
                          const nextCh = CHARACTERS.find((c) => c.id === e.target.value);
                          updateScene(sc.id, {
                            characterId: e.target.value,
                            characterNameDisplay: nextCh?.khmerName || sc.characterNameDisplay
                          });
                        }}
                        aria-label="Scene character"
                        className="px-2 py-1 rounded bg-[#081228] border border-slate-800 text-[10px] text-amber-200"
                      >
                        {CHARACTERS.map((ch) => (
                          <option key={ch.id} value={ch.id}>
                            {ch.khmerName}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 mb-1">
                        អត្ថបទ Voiceover ({project.outputLanguage.toUpperCase()})
                      </label>
                      <textarea
                        rows={2}
                        value={sc.narrationVoiceoverText}
                        onChange={(e) =>
                          updateScene(sc.id, { narrationVoiceoverText: e.target.value })
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg bg-[#081228] border border-slate-800 text-xs text-slate-100 outline-none focus:border-cyan-400"
                      />
                    </div>

                    {sc.voiceoverAudioUrl && (
                      <audio src={sc.voiceoverAudioUrl} controls className="w-full h-8" />
                    )}
                  </div>

                  {/* Per-Scene Step Controls */}
                  <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-800/80">
                    <button
                      type="button"
                      disabled={isBusy || isPipelineRunning}
                      onClick={() => void handleRegenerateSingleKeyframe(sc)}
                      className="px-2 py-1 rounded bg-[#081228] hover:bg-cyan-500/20 border border-slate-700 text-[10px] font-bold text-cyan-200 flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw className={`w-3 h-3 ${isBusy ? "animate-spin" : ""}`} />
                      <span>បង្កើតរូបថ្មី</span>
                    </button>

                    <label className="px-2 py-1 rounded bg-[#081228] hover:bg-amber-500/20 border border-slate-700 text-[10px] font-bold text-amber-200 flex items-center gap-1 cursor-pointer">
                      <Upload className="w-3 h-3" />
                      <span>ប្តូររូប</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => void handleUploadCustomSceneKeyframe(sc.id, e)}
                        className="hidden"
                      />
                    </label>

                    <button
                      type="button"
                      disabled={isBusy || isPipelineRunning || !sc.keyframeUrl}
                      onClick={() => void handleRegenerateSingleClip(sc)}
                      className="px-2 py-1 rounded bg-[#081228] hover:bg-sky-500/20 border border-slate-700 text-[10px] font-bold text-sky-200 flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      <Video className="w-3 h-3" />
                      <span>ក្លីបថ្មី</span>
                    </button>

                    <button
                      type="button"
                      disabled={isBusy || isPipelineRunning}
                      onClick={() => void handleRegenerateSingleVoice(sc)}
                      className="px-2 py-1 rounded bg-[#081228] hover:bg-emerald-500/20 border border-slate-700 text-[10px] font-bold text-emerald-200 flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      <Mic className="w-3 h-3" />
                      <span>សំឡេងថ្មី</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};
