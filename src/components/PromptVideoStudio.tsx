import React, { useEffect, useRef, useState } from "react";
import {
  AiEngineId,
  BrandConfig,
  CinemaFormat,
  PromptAudioMode,
  PromptCameraStyle,
  PromptVideoPlan,
  PromptVideoShot,
  TalkingObjectAnalysis,
  TalkingObjectEmotion,
  ThumbnailColorComboId,
  Typography3DStyleId,
  VideoVfxFlags,
  VisualWorldPreset
} from "../types";
import { AiEngineSelector } from "./AiEngineSelector";
import { getStoredAiEngine, setStoredAiEngine } from "../utils/aiRegistry";
import {
  DEFAULT_VIDEO_VFX_FLAGS,
  draw3DTypographyTitle,
  fetchPromptVideoPlan,
  GeneratedPromptVideoResult,
  generatePromptVideo,
  THUMBNAIL_COLOR_COMBOS,
  TYPOGRAPHY_3D_STYLES,
  VISUAL_WORLD_PRESETS
} from "../utils/promptVideoGenerator";
import {
  analyzeTalkingObjectImage,
  drawPixarTalkingFaceRig,
  GeneratedTalkingObjectResult,
  generateTalkingObjectVideo,
  loadImageElement
} from "../utils/talkingObjectGenerator";
import { CHARACTERS } from "../data/characters";
import { downloadFile } from "../utils/audio";
import {
  Clapperboard,
  Download,
  Eye,
  Film,
  ImagePlus,
  Images,
  Mic,
  Move,
  Music,
  RefreshCw,
  ScanFace,
  Send,
  Smile,
  Sparkles,
  Upload,
  Video,
  Wand2,
  X
} from "lucide-react";

interface PromptVideoStudioProps {
  brandConfig: BrandConfig;
  onSendToTimeline: (videoUrl: string, duration: number, title: string) => void;
  onOpenCinemaAi?: () => void;
  selectedAiEngine?: AiEngineId;
  onChangeAiEngine?: (engine: AiEngineId) => void;
  injectedPrompt?: { id: string; text: string; narration?: string } | null;
  onConsumeInjectedPrompt?: () => void;
}

type StudioMode = "talking_object" | "prompt_video";

const EMOTION_OPTIONS: Array<{ id: TalkingObjectEmotion; label: string }> = [
  { id: "excited", label: "រំភើប (Excited)" },
  { id: "surprised", label: "ភ្ញាក់ផ្អើល (Surprised)" },
  { id: "happy", label: "រីករាយ (Happy)" },
  { id: "grumpy", label: "មួរម៉ៅកំប្លែង (Grumpy)" },
  { id: "dramatic", label: "រំជួលចិត្ត (Dramatic)" },
  { id: "chill", label: "ស្ងប់ស្ងាត់ (Chill)" }
];

const DEFAULT_ANALYSIS: TalkingObjectAnalysis = {
  objectNameKhmer: "វត្ថុមានជីវិត 3D",
  emotion: "excited",
  eyeCenterX: 0.5,
  eyeCenterY: 0.44,
  eyeScale: 0.28,
  mouthCenterX: 0.5,
  mouthCenterY: 0.62,
  mouthScale: 0.22,
  objectBounds: { x: 0.22, y: 0.2, w: 0.56, h: 0.62 },
  eyebrowColor: "#1C1917",
  mouthRimColor: "#D6CFC7",
  irisColor: "#92541E",
  suggestedDialogueKhmer: "",
  suggestedVoiceCharacterId: "kolap"
};

export const PromptVideoStudio: React.FC<PromptVideoStudioProps> = ({
  brandConfig,
  onSendToTimeline,
  onOpenCinemaAi,
  selectedAiEngine,
  onChangeAiEngine,
  injectedPrompt,
  onConsumeInjectedPrompt
}) => {
  const [localAiEngine, setLocalAiEngine] = useState<AiEngineId>(() => getStoredAiEngine());
  const activeAiEngine = selectedAiEngine ?? localAiEngine;
  const handleEngineChange = (next: AiEngineId) => {
    setStoredAiEngine(next);
    setLocalAiEngine(next);
    onChangeAiEngine?.(next);
  };
  const [studioMode, setStudioMode] = useState<StudioMode>("prompt_video");

  // --- Mode 1: Prompt-to-Video State ---
  const [prompt, setPrompt] = useState<string>("");
  const [customNarrationText, setCustomNarrationText] = useState<string>("");
  const [narrationVoiceId, setNarrationVoiceId] = useState<string>("sreymom");
  const [draftPlan, setDraftPlan] = useState<PromptVideoPlan | null>(null);
  const [isEnhancingPrompt, setIsEnhancingPrompt] = useState<boolean>(false);
  const [isPreviewingPlan, setIsPreviewingPlan] = useState<boolean>(false);

  const [durationSec, setDurationSec] = useState<number>(12);
  const [cinemaFormat, setCinemaFormat] = useState<CinemaFormat>("widescreen_169");
  const [audioMode, setAudioMode] = useState<PromptAudioMode>("auto");

  // Upgraded Effects, 3D Typography & 12 Color Combos
  const [showFxStudio, setShowFxStudio] = useState<boolean>(false);
  const [visualPreset, setVisualPreset] = useState<VisualWorldPreset>("auto");
  const [colorComboId, setColorComboId] = useState<ThumbnailColorComboId>("auto");
  const [typography3DStyle, setTypography3DStyle] = useState<Typography3DStyleId>("none");
  const [title3DText, setTitle3DText] = useState<string>("");
  const [vfxFlags, setVfxFlags] = useState<VideoVfxFlags>(DEFAULT_VIDEO_VFX_FLAGS);
  const typoPreviewRef = useRef<HTMLCanvasElement | null>(null);

  const [customPerformerUrl, setCustomPerformerUrl] = useState<string>("");
  const [customPerformerName, setCustomPerformerName] = useState<string>("");
  const [customSceneImages, setCustomSceneImages] = useState<Array<{ name: string; url: string }>>([]);
  const [customBackdropVideoFile, setCustomBackdropVideoFile] = useState<File | null>(null);
  const [customBackdropVideoUrl, setCustomBackdropVideoUrl] = useState<string>("");
  const [customBackdropVideoName, setCustomBackdropVideoName] = useState<string>("");
  const [customAudioFile, setCustomAudioFile] = useState<File | null>(null);

  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [progress, setProgress] = useState<{ pct: number; msg: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<GeneratedPromptVideoResult | null>(null);

  useEffect(() => {
    const canvas = typoPreviewRef.current;
    if (!canvas || !showFxStudio || typography3DStyle === "none" || !title3DText.trim()) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const combo = THUMBNAIL_COLOR_COMBOS.find((c) => c.id === colorComboId) || THUMBNAIL_COLOR_COMBOS[0];
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const bg = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
    bg.addColorStop(0, "#050711");
    bg.addColorStop(1, "#111827");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    draw3DTypographyTitle(
      ctx,
      title3DText.trim(),
      typography3DStyle,
      canvas.width * 0.5,
      canvas.height * 0.52,
      canvas.width * 0.88,
      40,
      1.2,
      { c1: combo.c1, c2: combo.c2, strobe: combo.strobe }
    );
  }, [showFxStudio, typography3DStyle, title3DText, colorComboId]);

  useEffect(() => {
    if (injectedPrompt?.text) {
      setStudioMode("prompt_video");
      setPrompt(injectedPrompt.text);
      if (injectedPrompt.narration) {
        setCustomNarrationText(injectedPrompt.narration);
        setAudioMode("music_plus_vocal");
      }
      setDraftPlan(null);
      onConsumeInjectedPrompt?.();
    }
  }, [injectedPrompt, onConsumeInjectedPrompt]);

  // --- Mode 2: 3D Talking Object (Image + Prompt -> Talking Video) State ---
  const [objectFile, setObjectFile] = useState<File | null>(null);
  const [objectImageDataUrl, setObjectImageDataUrl] = useState<string>("");
  const [objectImageName, setObjectImageName] = useState<string>("");
  const [talkingPrompt, setTalkingPrompt] = useState<string>("");
  const [talkingDialogue, setTalkingDialogue] = useState<string>("");
  const [talkingVoiceId, setTalkingVoiceId] = useState<string>("kolap");
  const [talkingCustomAudio, setTalkingCustomAudio] = useState<File | null>(null);
  const [showTalkingSubtitles, setShowTalkingSubtitles] = useState<boolean>(true);
  const [rig, setRig] = useState<TalkingObjectAnalysis>(DEFAULT_ANALYSIS);
  const [isAnalyzingObject, setIsAnalyzingObject] = useState<boolean>(false);
  const [isGeneratingTalking, setIsGeneratingTalking] = useState<boolean>(false);
  const [talkingProgress, setTalkingProgress] = useState<{ pct: number; msg: string } | null>(
    null
  );
  const [talkingError, setTalkingError] = useState<string | null>(null);
  const [talkingResult, setTalkingResult] = useState<GeneratedTalkingObjectResult | null>(null);

  // Interactive Rig Preview Canvas & Dragging
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const loadedPreviewImgRef = useRef<HTMLImageElement | null>(null);
  const [dragTarget, setDragTarget] = useState<"eyes" | "mouth" | null>(null);

  useEffect(() => {
    if (!objectImageDataUrl) {
      loadedPreviewImgRef.current = null;
      return;
    }
    let cancelled = false;
    loadImageElement(objectImageDataUrl)
      .then((img) => {
        if (!cancelled) {
          loadedPreviewImgRef.current = img;
        }
      })
      .catch(() => {
        if (!cancelled) loadedPreviewImgRef.current = null;
      });
    return () => {
      cancelled = true;
    };
  }, [objectImageDataUrl]);

  // Live animated preview loop of 3D Pixar face rig on uploaded photo
  useEffect(() => {
    if (studioMode !== "talking_object" || !objectImageDataUrl) return;
    let rafId = 0;
    const startMs = performance.now();

    const drawLoop = () => {
      const canvas = previewCanvasRef.current;
      const img = loadedPreviewImgRef.current;
      if (canvas && img) {
        const iw = img.naturalWidth || 720;
        const ih = img.naturalHeight || 720;
        const scale = Math.min(1, 680 / Math.max(iw, ih));
        const cw = Math.max(320, Math.round(iw * scale));
        const ch = Math.max(320, Math.round(ih * scale));
        if (canvas.width !== cw || canvas.height !== ch) {
          canvas.width = cw;
          canvas.height = ch;
        }
        const ctx = canvas.getContext("2d");
        if (ctx) {
          const t = (performance.now() - startMs) / 1000;
          const cycle = t % 3.2;
          const blink =
            cycle > 1.7 && cycle < 1.88 ? Math.sin(((cycle - 1.7) / 0.18) * Math.PI) : 0;
          const idleSpeech = Math.max(
            0,
            Math.sin(t * 5.2) * 0.28 + Math.sin(t * 9.7) * 0.18 + 0.12
          );

          ctx.clearRect(0, 0, cw, ch);
          ctx.drawImage(img, 0, 0, cw, ch);

          drawPixarTalkingFaceRig(ctx, cw, ch, rig, {
            timeSec: t,
            mouthOpen: idleSpeech,
            mouthWidth: 0.92 + Math.sin(t * 3.4) * 0.14,
            blinkAmount: blink,
            lookX: Math.sin(t * 1.3) * 0.4,
            lookY: Math.cos(t * 1.7) * 0.2,
            bounce: idleSpeech * 0.4,
            emotion: rig.emotion
          });

          // Subtle drag handle crosshairs when hovering/editing
          ctx.save();
          ctx.strokeStyle = "rgba(34, 211, 238, 0.55)";
          ctx.setLineDash([4, 4]);
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          ctx.arc(rig.eyeCenterX * cw, rig.eyeCenterY * ch, 10, 0, Math.PI * 2);
          ctx.stroke();

          ctx.strokeStyle = "rgba(251, 191, 36, 0.65)";
          ctx.beginPath();
          ctx.arc(rig.mouthCenterX * cw, rig.mouthCenterY * ch, 9, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      }
      rafId = requestAnimationFrame(drawLoop);
    };

    rafId = requestAnimationFrame(drawLoop);
    return () => cancelAnimationFrame(rafId);
  }, [studioMode, objectImageDataUrl, rig]);

  const runObjectAutoDetect = async (file: File, promptVal: string, dialogueVal: string) => {
    setIsAnalyzingObject(true);
    setTalkingError(null);
    try {
      const { analysis, imageDataUrl } = await analyzeTalkingObjectImage(
        file,
        promptVal,
        dialogueVal
      );
      setObjectImageDataUrl(imageDataUrl);
      setRig(analysis);
      if (!dialogueVal.trim() && analysis.suggestedDialogueKhmer) {
        setTalkingDialogue(analysis.suggestedDialogueKhmer);
      }
      if (analysis.suggestedVoiceCharacterId) {
        setTalkingVoiceId(analysis.suggestedVoiceCharacterId);
      }
    } catch (err: any) {
      console.error("Talking object analysis failed:", err);
      setTalkingError(err?.message || "មិនអាចស្វែងរកទីតាំងវត្ថុបានទេ សូមសាកល្បងម្ដងទៀត។");
    } finally {
      setIsAnalyzingObject(false);
    }
  };

  const handleObjectPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setObjectFile(file);
    setObjectImageName(file.name);
    setTalkingResult(null);
    setObjectImageDataUrl(URL.createObjectURL(file));
    await runObjectAutoDetect(file, talkingPrompt, talkingDialogue);
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const nx = Math.max(0.08, Math.min(0.92, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0.08, Math.min(0.92, (e.clientY - rect.top) / rect.height));

    const distEyes = Math.hypot(nx - rig.eyeCenterX, ny - rig.eyeCenterY);
    const distMouth = Math.hypot(nx - rig.mouthCenterX, ny - rig.mouthCenterY);

    setDragTarget(distEyes <= distMouth ? "eyes" : "mouth");
    canvas.setPointerCapture(e.pointerId);
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragTarget) return;
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const nx = Math.max(0.1, Math.min(0.9, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0.1, Math.min(0.9, (e.clientY - rect.top) / rect.height));

    setRig((prev) =>
      dragTarget === "eyes"
        ? { ...prev, eyeCenterX: nx, eyeCenterY: ny }
        : { ...prev, mouthCenterX: nx, mouthCenterY: ny }
    );
  };

  const handleCanvasPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragTarget) return;
    setDragTarget(null);
    try {
      previewCanvasRef.current?.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const handleGenerateTalkingVideo = async () => {
    if (!objectImageDataUrl) {
      setTalkingError("សូមបញ្ចូលរូបភាពវត្ថុ (ឧ. កែវទឹក កែវកាហ្វេ ដប ឬតុក្កតា) ជាមុនសិន។");
      return;
    }
    if (!talkingDialogue.trim() && !talkingCustomAudio) {
      setTalkingError("សូមសរសេរអត្ថបទដែលវត្ថុត្រូវនិយាយ ឬបញ្ចូលសំឡេងផ្ទាល់ខ្លួន។");
      return;
    }

    setTalkingError(null);
    setIsGeneratingTalking(true);
    setTalkingProgress({ pct: 5, msg: "កំពុងត្រៀមរូបភាព 3D Pixar Mascot..." });

    try {
      const res = await generateTalkingObjectVideo({
        imageDataUrl: objectImageDataUrl,
        analysis: rig,
        spokenText: talkingDialogue.trim(),
        voiceCharacterId: talkingVoiceId,
        customAudioFile: talkingCustomAudio,
        showSubtitles: showTalkingSubtitles,
        brandConfig,
        onProgress: (pct, msg) => setTalkingProgress({ pct, msg })
      });
      setTalkingResult(res);
    } catch (err: any) {
      console.error("Talking object render error:", err);
      setTalkingError(err?.message || "ការបង្កើតវីដេអូវត្ថុចេះនិយាយបានជួបបញ្ហា។");
    } finally {
      setIsGeneratingTalking(false);
    }
  };

  // --- Mode 1 Handlers ---
  const handlePerformerUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCustomPerformerUrl(URL.createObjectURL(file));
    setCustomPerformerName(file.name);
  };

  const handleVideoClipUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCustomBackdropVideoFile(file);
    setCustomBackdropVideoUrl(URL.createObjectURL(file));
    setCustomBackdropVideoName(file.name);
  };

  const handleSceneImagesUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).slice(0, 4);
    if (files.length === 0) return;
    setCustomSceneImages((prev) => [
      ...prev,
      ...files.map((f) => ({ name: f.name, url: URL.createObjectURL(f) }))
    ].slice(0, 4));
  };

  const handleAudioUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCustomAudioFile(file);
  };

  const handleEnhancePrompt = async () => {
    if (!prompt.trim()) {
      setError("សូមវាយគំនិតខ្លីៗជាមុនសិន មុននឹងចុច AI ពង្រឹង Prompt។");
      return;
    }
    setError(null);
    setIsEnhancingPrompt(true);
    try {
      const res = await fetch("/api/ai/enhance-video-prompt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: prompt.trim(),
          cinemaFormat,
          selectedModel: activeAiEngine
        })
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || data.error || "មិនអាចពង្រឹង Prompt បានទេ");
      }
      if (data.enhancedPrompt) {
        setPrompt(String(data.enhancedPrompt));
      }
      if (data.suggestedVoiceoverKhmer && !customNarrationText.trim()) {
        setCustomNarrationText(String(data.suggestedVoiceoverKhmer));
        setAudioMode("music_plus_vocal");
      }
      setDraftPlan(null);
    } catch (err: any) {
      setError(err?.message || "មានបញ្ហាក្នុងការពង្រឹង Prompt ដោយ AI");
    } finally {
      setIsEnhancingPrompt(false);
    }
  };

  const handlePreviewPlan = async () => {
    if (!prompt.trim()) {
      setError("សូមសរសេរ Prompt អធិប្បាយពីវីដេអូជាមុនសិន។");
      return;
    }
    setError(null);
    setIsPreviewingPlan(true);
    try {
      const plan = await fetchPromptVideoPlan({
        prompt: prompt.trim(),
        durationSec,
        audioMode,
        customNarrationText: customNarrationText.trim()
      });
      setDraftPlan(plan);
    } catch (err: any) {
      setError(err?.message || "មិនអាចវិភាគឈុត AI បានទេ");
    } finally {
      setIsPreviewingPlan(false);
    }
  };

  const updateDraftShot = (index: number, patch: Partial<PromptVideoShot>) => {
    setDraftPlan((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        shots: prev.shots.map((s, idx) => (idx === index ? { ...s, ...patch } : s))
      };
    });
  };

  const handleGenerate = async () => {
    if (!prompt.trim()) {
      setError("សូមសរសេរ Prompt អធិប្បាយពីវីដេអូដែលអ្នកចង់បង្កើតជាមុនសិន។");
      return;
    }
    if (audioMode === "music_only" && !customAudioFile) {
      setError("សូម Upload ឯកសារភ្លេងផ្ទាល់ខ្លួន (.MP3/.WAV) ឬជ្រើសរើសប្រភេទសំឡេង 'ស្វ័យប្រវត្តិ'។");
      return;
    }

    setError(null);
    setIsGenerating(true);
    setProgress({ pct: 4, msg: "កំពុងចាប់ផ្តើមប្រព័ន្ធ AI Prompt-to-Video..." });

    try {
      const res = await generatePromptVideo({
        prompt: prompt.trim(),
        durationSec,
        cinemaFormat,
        audioMode,
        visualPreset,
        colorComboId,
        typography3DStyle,
        title3DText: title3DText.trim(),
        vfxFlags,
        customPerformerUrl: customPerformerUrl || undefined,
        customSceneImageUrls: customSceneImages.map((img) => img.url),
        customBackdropVideoFile,
        customBackdropVideoUrl: customBackdropVideoUrl || undefined,
        customAudioFile,
        customNarrationText: customNarrationText.trim() || undefined,
        narrationVoiceId,
        precomputedPlan: draftPlan,
        brandConfig,
        onProgress: (pct, msg) => setProgress({ pct, msg })
      });
      setResult(res);
      setDraftPlan(res.plan);
    } catch (err: any) {
      console.error("Prompt Video Generation Error:", err);
      setError(err?.message || "ការបង្កើតវីដេអូតាម Prompt បានជួបបញ្ហា។");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDownloadVideo = () => {
    if (!result) return;
    const isMp4 = result.mimeType === "video/mp4";
    downloadFile(
      result.videoBlob,
      `JK_StudioAi_Prompt_Video_${Date.now()}.${isMp4 ? "mp4" : "webm"}`,
      result.mimeType
    );
  };

  return (
    <div className="space-y-6">
      {/* Studio Heading & Mode Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[var(--studio-border)] pb-5">
        <div className="space-y-1.5">
          <p className="text-xs font-bold tracking-wider text-[var(--studio-accent-gold)] uppercase">
            {studioMode === "talking_object"
              ? "IMAGE TO 3D TALKING OBJECT ENGINE"
              : "PROMPT-TO-VIDEO AI ENGINE"}
          </p>
          <h1 className="font-angkor text-2xl sm:text-3xl font-bold text-[var(--studio-text)] leading-snug">
            {studioMode === "talking_object"
              ? "បង្កើតវត្ថុចេះនិយាយ 3D (រូបភាព + Prompt)"
              : "សរសេរ Prompt បង្កើតវីដេអូ AI"}
          </h1>
          <p className="text-sm text-[var(--studio-muted)] max-w-2xl leading-relaxed">
            {studioMode === "talking_object"
              ? "បញ្ចូលរូបភាពវត្ថុ (កែវទឹក កែវកាហ្វេ ដប ឬតុក្កតា) រួចសរសេរអត្ថបទ — AI នឹងដំឡើងភ្នែក 3D ចិញ្ចើម និងមាត់និយាយតាមសំឡេងពិតៗ។"
              : "សរសេរ Prompt រៀបចំឈុតឆាក Storyboard បញ្ចូលរូបភាព ១–៤ សន្លឹក ឬវីដេអូថតពិតដើម្បីផលិតវីដេអូ HD រួមទាំងសំឡេងអានខ្មែរ។"}
          </p>
        </div>

        {/* 2-Tab Mode Switcher + AI Engine Selector */}
        <div className="flex flex-wrap items-center gap-2 studio-surface p-1.5 rounded-xl border shrink-0">
          <AiEngineSelector
            value={activeAiEngine}
            onChange={handleEngineChange}
            taskHint={studioMode === "talking_object" ? "vision_rig" : "video_plan"}
            compact
          />

          <button
            type="button"
            onClick={() => setStudioMode("prompt_video")}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              studioMode === "prompt_video"
                ? "bg-gradient-to-r from-cyan-400 to-sky-400 text-slate-950 shadow-xs"
                : "text-[var(--studio-muted)] hover:text-[var(--studio-text)] hover:bg-[var(--studio-surface-2)]"
            }`}
          >
            <Clapperboard className="w-4 h-4" />
            <span>Text / Image → Video</span>
          </button>

          <button
            type="button"
            onClick={() => setStudioMode("talking_object")}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              studioMode === "talking_object"
                ? "bg-gradient-to-r from-amber-400 to-orange-400 text-slate-950 shadow-xs"
                : "text-[var(--studio-muted)] hover:text-[var(--studio-text)] hover:bg-[var(--studio-surface-2)]"
            }`}
          >
            <Smile className="w-4 h-4" />
            <span>វត្ថុចេះនិយាយ 3D</span>
          </button>

          {onOpenCinemaAi && (
            <button
              type="button"
              onClick={onOpenCinemaAi}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold studio-surface-2 border border-[var(--studio-border)] text-[var(--studio-accent-gold)] hover:border-amber-400/60 transition-all cursor-pointer"
              title="បើកមុខងារភាពយន្តពិត ComfyUI + Wan 2.1 / Lip-Sync / F5-TTS"
            >
              <Film className="w-3.5 h-3.5" />
              <span>ភាពយន្ត AI</span>
            </button>
          )}
        </div>
      </div>

      {/* ===================================================================== */}
      {/* MODE 2: IMAGE -> 3D PIXAR TALKING OBJECT STUDIO                        */}
      {/* ===================================================================== */}
      {studioMode === "talking_object" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Controls */}
          <section className="lg:col-span-5 alen-panel border rounded-2xl p-5 sm:p-6 space-y-5">
            {/* Step 1: Upload Photo */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="text-sm font-bold text-[var(--studio-accent-gold)]">
                  ១. បញ្ចូលរូបភាពវត្ថុ (Photo Input)
                </label>
                {objectImageDataUrl && (
                  <span className="text-xs font-semibold text-[var(--studio-accent-cyan)]">
                    {rig.objectNameKhmer}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-3">
                <label className="flex-1 flex items-center justify-center gap-2.5 px-4 py-3.5 rounded-xl studio-input hover:border-amber-400/60 border border-dashed text-xs font-semibold text-[var(--studio-text)] cursor-pointer transition-colors">
                  <ImagePlus className="w-4 h-4 text-[var(--studio-accent-gold)] shrink-0" />
                  <span className="truncate">
                    {objectImageName || "ជ្រើសរើសរូបភាព (កែវទឹក កែវកាហ្វេ ដប តុក្កតា...)"}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleObjectPhotoUpload}
                    className="hidden"
                  />
                </label>

                {objectFile && (
                  <button
                    type="button"
                    disabled={isAnalyzingObject}
                    onClick={() => runObjectAutoDetect(objectFile, talkingPrompt, talkingDialogue)}
                    title="ឲ្យ AI ស្វែងរកទីតាំងភ្នែក និងមាត់ម្ដងទៀត"
                    className="flex items-center gap-1.5 px-3 py-3.5 rounded-xl studio-surface-2 hover:border-cyan-400/60 border text-xs font-semibold text-[var(--studio-accent-cyan)] cursor-pointer disabled:opacity-50 shrink-0"
                  >
                    <ScanFace className={`w-4 h-4 ${isAnalyzingObject ? "animate-pulse" : ""}`} />
                    <span>{isAnalyzingObject ? "កំពុងរក..." : "AI រកមុខ"}</span>
                  </button>
                )}
              </div>
            </div>

            {/* Step 2: Prompt & Spoken Dialogue */}
            <div className="space-y-2">
              <label
                htmlFor="talking-dialogue-input"
                className="block text-sm font-bold text-[var(--studio-accent-cyan)]"
              >
                ២. អត្ថបទដែលវត្ថុនឹងនិយាយ (Spoken Dialogue)
              </label>
              <textarea
                id="talking-dialogue-input"
                rows={3}
                value={talkingDialogue}
                onChange={(e) => setTalkingDialogue(e.target.value)}
                placeholder="សរសេរអ្វីដែលកែវ ឬវត្ថុត្រូវនិយាយជាភាសាខ្មែរ ឬអង់គ្លេស..."
                className="w-full rounded-xl studio-input border focus:border-amber-300 focus:outline-none p-3.5 text-sm leading-relaxed"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="talking-style-prompt"
                className="block text-xs font-semibold text-[var(--studio-muted)]"
              >
                Prompt បរិយាយស្ទាយ៍ចលនា (Style Prompt)
              </label>
              <input
                id="talking-style-prompt"
                type="text"
                value={talkingPrompt}
                onChange={(e) => setTalkingPrompt(e.target.value)}
                placeholder="ឧ. Pixar 3D talking mascot, big expressive eyes, rubbery mouth..."
                className="w-full rounded-lg studio-input border focus:border-amber-300 focus:outline-none px-3 py-2 text-xs"
              />
            </div>

            {/* Step 3: Voice, Emotion, Custom Audio */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="talking-voice-select"
                  className="block text-xs font-semibold text-[var(--studio-muted)] mb-1.5"
                >
                  សំឡេងតួអង្គ (Voice)
                </label>
                <select
                  id="talking-voice-select"
                  value={talkingVoiceId}
                  onChange={(e) => setTalkingVoiceId(e.target.value)}
                  className="w-full rounded-lg studio-input border px-2.5 py-2 text-xs font-semibold"
                >
                  {CHARACTERS.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.khmerName} ({c.role.split("/")[0].trim()})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="talking-emotion-select"
                  className="block text-xs font-semibold text-[var(--studio-muted)] mb-1.5"
                >
                  ទឹកមុខ 3D (Emotion)
                </label>
                <select
                  id="talking-emotion-select"
                  value={rig.emotion}
                  onChange={(e) =>
                    setRig((prev) => ({
                      ...prev,
                      emotion: e.target.value as TalkingObjectEmotion
                    }))
                  }
                  className="w-full rounded-lg studio-input border px-2.5 py-2 text-xs font-semibold"
                >
                  {EMOTION_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Fine-Tuning Face Rig Controls */}
            <div className="border-t border-[var(--studio-border)] pt-3.5 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-[var(--studio-accent-gold)] flex items-center gap-1.5">
                  <Eye className="w-3.5 h-3.5 text-[var(--studio-accent-cyan)]" />
                  កែសម្រួលទំហំភ្នែក និងមាត់ 3D
                </span>
                <label className="flex items-center gap-1.5 text-[var(--studio-text)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showTalkingSubtitles}
                    onChange={(e) => setShowTalkingSubtitles(e.target.checked)}
                    className="accent-amber-400"
                  />
                  <span>បង្ហាញអក្សររត់</span>
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <div className="flex justify-between text-[var(--studio-muted)] mb-1">
                    <span>ទំហំភ្នែក</span>
                    <span className="font-mono font-bold text-[var(--studio-accent-cyan)] tabular-nums">
                      {Math.round(rig.eyeScale * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.12}
                    max={0.44}
                    step={0.01}
                    value={rig.eyeScale}
                    onChange={(e) =>
                      setRig((prev) => ({ ...prev, eyeScale: Number(e.target.value) }))
                    }
                    className="w-full accent-cyan-400"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-[var(--studio-muted)] mb-1">
                    <span>ទំហំមាត់</span>
                    <span className="font-mono font-bold text-[var(--studio-accent-gold)] tabular-nums">
                      {Math.round(rig.mouthScale * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.1}
                    max={0.38}
                    step={0.01}
                    value={rig.mouthScale}
                    onChange={(e) =>
                      setRig((prev) => ({ ...prev, mouthScale: Number(e.target.value) }))
                    }
                    className="w-full accent-amber-400"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-1">
                <div className="flex items-center gap-3">
                  <label className="flex items-center gap-1.5 text-[var(--studio-text)]">
                    <span>ប្រស្រីភ្នែក</span>
                    <input
                      type="color"
                      value={rig.irisColor}
                      onChange={(e) =>
                        setRig((prev) => ({ ...prev, irisColor: e.target.value }))
                      }
                      className="w-6 h-6 rounded border border-[var(--studio-border)] bg-transparent cursor-pointer"
                    />
                  </label>
                  <label className="flex items-center gap-1.5 text-[var(--studio-text)]">
                    <span>ចិញ្ចើម</span>
                    <input
                      type="color"
                      value={rig.eyebrowColor}
                      onChange={(e) =>
                        setRig((prev) => ({ ...prev, eyebrowColor: e.target.value }))
                      }
                      className="w-6 h-6 rounded border border-[var(--studio-border)] bg-transparent cursor-pointer"
                    />
                  </label>
                </div>

                <label className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg studio-input hover:border-cyan-400/60 border text-xs text-[var(--studio-text)] cursor-pointer max-w-[190px]">
                  <Music className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span className="truncate">
                    {talkingCustomAudio?.name || "សំឡេង MP3 ផ្ទាល់"}
                  </span>
                  <input
                    type="file"
                    accept="audio/*"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) setTalkingCustomAudio(f);
                    }}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            {talkingError && (
              <div className="rounded-xl bg-rose-950/60 border border-rose-400/40 px-3.5 py-2.5 text-xs text-rose-200">
                {talkingError}
              </div>
            )}

            <button
              type="button"
              onClick={handleGenerateTalkingVideo}
              disabled={isGeneratingTalking || isAnalyzingObject}
              className="w-full flex items-center justify-center gap-2 py-3.5 px-5 rounded-xl bg-gradient-to-r from-amber-400 via-orange-400 to-cyan-400 hover:brightness-105 text-slate-950 font-extrabold text-sm shadow-sm transition-all cursor-pointer disabled:opacity-60"
            >
              {isGeneratingTalking ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>កំពុងផលិតវីដេអូ 3D... ({talkingProgress?.pct ?? 0}%)</span>
                </>
              ) : (
                <>
                  <Wand2 className="w-4 h-4" />
                  <span>បង្កើតវីដេអូវត្ថុចេះនិយាយ 3D</span>
                </>
              )}
            </button>

            {talkingProgress && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs text-[var(--studio-accent-gold)]">
                  <span>{talkingProgress.msg}</span>
                  <span className="font-mono font-bold text-[var(--studio-accent-cyan)] tabular-nums">
                    {talkingProgress.pct}%
                  </span>
                </div>
                <div className="h-2 w-full rounded-full studio-input overflow-hidden border">
                  <div
                    className="h-full bg-gradient-to-r from-amber-400 to-cyan-400 transition-all duration-300"
                    style={{ width: `${talkingProgress.pct}%` }}
                  />
                </div>
              </div>
            )}
          </section>

          {/* Right Live Rig Canvas + Generated Talking Video Output */}
          <section className="lg:col-span-7 space-y-5">
            {/* Live Interactive Rig Preview */}
            <div className="studio-surface border rounded-2xl p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ScanFace className="w-4 h-4 text-[var(--studio-accent-cyan)]" />
                  <h2 className="text-sm font-bold text-[var(--studio-text)]">
                    ម៉ូនីទ័រដំឡើងមុខ 3D ផ្ទាល់ (អាចចុចអូសភ្នែក/មាត់លើរូបបាន)
                  </h2>
                </div>
                {objectImageDataUrl && (
                  <span className="text-xs text-[var(--studio-accent-gold)] flex items-center gap-1">
                    <Move className="w-3.5 h-3.5" /> ចុចអូសត្រង់ភ្នែក ឬមាត់ដើម្បីប្ដូរទីតាំង
                  </span>
                )}
              </div>

              {objectImageDataUrl ? (
                <div className="studio-media-stage relative rounded-xl overflow-hidden bg-[#040814] border border-[var(--studio-border)] flex items-center justify-center">
                  <canvas
                    ref={previewCanvasRef}
                    onPointerDown={handleCanvasPointerDown}
                    onPointerMove={handleCanvasPointerMove}
                    onPointerUp={handleCanvasPointerUp}
                    onPointerCancel={handleCanvasPointerUp}
                    className="max-h-[420px] w-auto max-w-full cursor-grab active:cursor-grabbing touch-none"
                  />
                  {isAnalyzingObject && (
                    <div className="absolute inset-0 bg-slate-950/70 backdrop-blur-xs flex flex-col items-center justify-center gap-2">
                      <RefreshCw className="w-6 h-6 text-amber-300 animate-spin" />
                      <span className="text-xs font-semibold text-cyan-100">
                        AI Vision កំពុងស្វែងរកទីតាំងមុខលើវត្ថុ...
                      </span>
                    </div>
                  )}
                </div>
              ) : (
                <label className="studio-media-stage h-[300px] rounded-xl bg-[#040814] border border-dashed border-[var(--studio-border)] hover:border-amber-400/60 flex flex-col items-center justify-center text-center px-6 space-y-3 cursor-pointer transition-colors">
                  <ImagePlus className="w-10 h-10 text-amber-300/80" />
                  <p className="text-sm font-semibold text-slate-200">
                    ចុចទីនេះដើម្បីបញ្ចូលរូបភាព (ឧ. កែវកាហ្វេ កែវទឹក ដប ឬវត្ថុប្រើប្រាស់)
                  </p>
                  <p className="text-xs text-slate-400 max-w-md">
                    AI នឹងរក្សាផ្ទៃខាងក្រោយ និងសាច់វត្ថុដើមទាំងស្រុង ហើយដំឡើងភ្នែក 3D ចិញ្ចើម
                    និងមាត់និយាយតាមសំឡេងពិតៗ។
                  </p>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleObjectPhotoUpload}
                    className="hidden"
                  />
                </label>
              )}
            </div>

            {/* Rendered Talking Video Result */}
            {talkingResult && (
              <div className="studio-surface border rounded-2xl p-4 sm:p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Video className="w-4 h-4 text-[var(--studio-accent-gold)]" />
                    <h2 className="text-sm font-bold text-[var(--studio-text)]">
                      វីដេអូវត្ថុចេះនិយាយ 3D លទ្ធផលពិត
                    </h2>
                  </div>
                  <span className="text-xs font-mono text-[var(--studio-accent-cyan)] tabular-nums">
                    {talkingResult.totalDuration.toFixed(1)}s • 3D Lip-Sync
                  </span>
                </div>

                <div className="studio-media-stage rounded-xl overflow-hidden bg-black border border-[var(--studio-border)] flex items-center justify-center">
                  <video
                    key={talkingResult.videoUrl}
                    src={talkingResult.videoUrl}
                    controls
                    autoPlay
                    loop
                    playsInline
                    className="w-full max-h-[420px] object-contain"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      downloadFile(
                        talkingResult.videoBlob,
                        `JK_StudioAi_Talking_Object_3D_${Date.now()}.webm`,
                        "video/webm"
                      )
                    }
                    className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    <span>ទាញយកវីដេអូ (.WebM HD)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      onSendToTimeline(
                        talkingResult.videoUrl,
                        talkingResult.totalDuration,
                        talkingResult.analysis.objectNameKhmer || "Talking_Object_3D"
                      )
                    }
                    className="flex items-center gap-2 px-4 py-2.5 rounded-xl studio-surface-2 border text-[var(--studio-text)] hover:border-cyan-400/60 font-bold text-xs cursor-pointer"
                  >
                    <Send className="w-4 h-4 text-[var(--studio-accent-cyan)]" />
                    <span>បញ្ជូនវីដេអូចូល J.K StudioAi Timeline</span>
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODE 1: PROMPT-TO-VIDEO AI ENGINE                                     */}
      {/* ===================================================================== */}
      {studioMode === "prompt_video" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Control Column */}
          <section className="lg:col-span-5 alen-panel rounded-2xl p-5 space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="prompt-video-textarea"
                  className="text-sm font-bold text-[var(--studio-accent-cyan)]"
                >
                  សរសេរ Prompt បញ្ជាវីដេអូ (Video Prompt)
                </label>
                <button
                  type="button"
                  onClick={handleEnhancePrompt}
                  disabled={isEnhancingPrompt || !prompt.trim()}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border studio-surface-2 text-xs font-bold text-[var(--studio-accent-gold)] hover:border-amber-300/70 disabled:opacity-50 cursor-pointer whitespace-nowrap"
                >
                  {isEnhancingPrompt ? (
                    <>
                      <RefreshCw className="w-3 h-3 animate-spin" />
                      កំពុងពង្រឹង...
                    </>
                  ) : (
                    <>
                      <Wand2 className="w-3 h-3" />
                      AI ពង្រឹង Prompt
                    </>
                  )}
                </button>
              </div>

              <textarea
                id="prompt-video-textarea"
                rows={4}
                value={prompt}
                onChange={(e) => {
                  setPrompt(e.target.value);
                  if (draftPlan) setDraftPlan(null);
                }}
                placeholder="ឧទាហរណ៍៖ សរសេរអធិប្បាយពីឆាកសកម្មភាព ផលិតផល ពន្លឺ កាមេរ៉ា និងបរិយាកាសវីដេអូដែលអ្នកចង់បាន..."
                className="w-full rounded-xl studio-input border focus:border-amber-300 focus:outline-none p-3.5 text-sm leading-relaxed"
              />
            </div>

            {/* Optional Khmer Voiceover / Subtitle Script */}
            <div className="space-y-2 studio-surface rounded-xl border p-3">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="prompt-narration-input"
                  className="text-xs font-bold text-[var(--studio-accent-gold)] flex items-center gap-1.5"
                >
                  <Mic className="w-3.5 h-3.5" />
                  សំឡេងអានរៀបរាប់ AI (Voiceover ខ្មែរ · ទទេក៏បាន)
                </label>
                <select
                  aria-label="Narrator Voice"
                  value={narrationVoiceId}
                  onChange={(e) => setNarrationVoiceId(e.target.value)}
                  className="studio-input rounded-lg border px-2 py-1 text-[11px] font-semibold"
                >
                  {CHARACTERS.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.khmerName}
                    </option>
                  ))}
                </select>
              </div>
              <textarea
                id="prompt-narration-input"
                rows={2}
                value={customNarrationText}
                onChange={(e) => setCustomNarrationText(e.target.value)}
                placeholder="វាយអត្ថបទខ្មែរសម្រាប់ឱ្យ AI អានបញ្ចូលសំឡេងផ្សព្វផ្សាយក្នុងវីដេអូ (ទទេតាមលំនាំដើម)..."
                className="w-full rounded-lg studio-input border focus:border-cyan-400 focus:outline-none p-2.5 text-xs leading-relaxed"
              />
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label
                  htmlFor="prompt-duration"
                  className="block text-xs font-semibold text-[var(--studio-muted)] mb-1"
                >
                  រយៈពេលវីដេអូ
                </label>
                <select
                  id="prompt-duration"
                  value={durationSec}
                  onChange={(e) => {
                    setDurationSec(Number(e.target.value));
                    setDraftPlan(null);
                  }}
                  className="w-full rounded-lg studio-input border px-2.5 py-2 text-xs font-semibold"
                >
                  <option value={8}>8 វិនាទី</option>
                  <option value={12}>12 វិនាទី (ល្អបំផុត)</option>
                  <option value={18}>18 វិនាទី</option>
                  <option value={30}>30 វិនាទី (Extended)</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="prompt-format"
                  className="block text-xs font-semibold text-[var(--studio-muted)] mb-1"
                >
                  ទំហំអេក្រង់
                </label>
                <select
                  id="prompt-format"
                  value={cinemaFormat}
                  onChange={(e) => setCinemaFormat(e.target.value as CinemaFormat)}
                  className="w-full rounded-lg studio-input border px-2.5 py-2 text-xs font-semibold"
                >
                  <option value="widescreen_169">16:9 YouTube/HD</option>
                  <option value="anamorphic_239">2.39:1 ភាពយន្ត</option>
                  <option value="vertical_916">9:16 Reels/Pinterest</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="prompt-audio-mode"
                  className="block text-xs font-semibold text-[var(--studio-muted)] mb-1"
                >
                  ប្រភេទសំឡេង
                </label>
                <select
                  id="prompt-audio-mode"
                  value={audioMode}
                  onChange={(e) => {
                    setAudioMode(e.target.value as PromptAudioMode);
                    setDraftPlan(null);
                  }}
                  className="w-full rounded-lg studio-input border px-2.5 py-2 text-xs font-semibold"
                >
                  <option value="auto">ស្វ័យប្រវត្តិ</option>
                  <option value="music_only">ភ្លេងផ្ទាល់ខ្លួន (MP3)</option>
                  <option value="music_plus_vocal">ភ្លេង + សំឡេងអាន AI</option>
                </select>
              </div>
            </div>

            {/* Upgraded Visual Worlds, VFX, 12 Color Combos & 12 3D Typography Studio */}
            <div className="studio-surface rounded-xl border p-3.5 space-y-3">
              <button
                type="button"
                onClick={() => setShowFxStudio((prev) => !prev)}
                className="w-full flex items-center justify-between gap-2 text-xs font-bold text-[var(--studio-accent-cyan)] cursor-pointer"
              >
                <span className="flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[var(--studio-accent-gold)]" />
                  <span>
                    Upgrade Effects · Cyberpunk / Trippy / Anyma · ពណ៌ ១២ ឈុត &amp; អក្សរ 3D
                  </span>
                </span>
                <span className="text-[11px] font-mono text-[var(--studio-muted)]">
                  {showFxStudio ? "បិទ ▴" : "បើក ▾"}
                </span>
              </button>

              {/* Quick 1-Click Sci-Fi / Trippy / Anyma World Pills always reachable */}
              <div className="flex flex-wrap gap-1.5">
                {VISUAL_WORLD_PRESETS.map((preset) => {
                  const active = visualPreset === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        setVisualPreset(preset.id);
                        if (preset.id !== "auto") {
                          if (!prompt.trim() || VISUAL_WORLD_PRESETS.some((p) => p.samplePrompt === prompt.trim())) {
                            setPrompt(preset.samplePrompt);
                            setDraftPlan(null);
                          }
                          if (preset.id === "digital_delirium_cyborg") {
                            setVfxFlags((prev) => ({ ...prev, glitchRgb: true, scanlines: true }));
                          } else if (preset.id === "cyberpunk_triangle_tunnel") {
                            setVfxFlags((prev) => ({ ...prev, anamorphicBloom: true, kineticZoomBeat: true }));
                          }
                        }
                      }}
                      className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold transition-colors cursor-pointer ${
                        active
                          ? "bg-gradient-to-r from-cyan-400 to-amber-400 text-slate-950 border-transparent"
                          : "studio-input text-[var(--studio-muted)] hover:text-[var(--studio-text)]"
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>

              {showFxStudio && (
                <div className="space-y-4 pt-2 border-t border-[var(--studio-border)]">
                  {/* Post-VFX Toggles */}
                  <div className="space-y-1.5">
                    <span className="block text-[11px] font-bold text-[var(--studio-accent-gold)]">
                      កម្រិត Effect វីដេអូ (Post-VFX)
                    </span>
                    <div className="flex flex-wrap gap-2 text-[11px]">
                      {[
                        { key: "anamorphicBloom" as const, label: "Anamorphic Bloom" },
                        { key: "glitchRgb" as const, label: "RGB Glitch" },
                        { key: "scanlines" as const, label: "Sci-Fi Scanlines" },
                        { key: "kineticZoomBeat" as const, label: "Beat Zoom Punch" },
                        { key: "vhsGrain" as const, label: "Cinema Grain" }
                      ].map((fx) => (
                        <label
                          key={fx.key}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg studio-input border cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={vfxFlags[fx.key]}
                            onChange={(e) =>
                              setVfxFlags((prev) => ({ ...prev, [fx.key]: e.target.checked }))
                            }
                            className="accent-cyan-400"
                          />
                          <span>{fx.label}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  {/* 12 Thumbnail Color Combinations */}
                  <div className="space-y-1.5">
                    <span className="block text-[11px] font-bold text-[var(--studio-accent-gold)]">
                      បន្សំពណ៌លេចធ្លោ ១២ ម៉ូត (Thumbnail Color Combinations)
                    </span>
                    <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5">
                      {THUMBNAIL_COLOR_COMBOS.map((combo) => {
                        const active = colorComboId === combo.id;
                        return (
                          <button
                            key={combo.id}
                            type="button"
                            onClick={() => setColorComboId(combo.id)}
                            className={`flex items-center gap-1.5 px-2 py-1.5 rounded-lg border text-left text-[11px] cursor-pointer transition-all ${
                              active
                                ? "studio-surface-2 border-[var(--studio-accent-gold)] ring-1 ring-amber-400/40"
                                : "studio-input hover:border-cyan-400/50"
                            }`}
                          >
                            <span
                              className="w-4 h-4 rounded shrink-0 border border-white/20"
                              style={{
                                background: `linear-gradient(135deg, ${combo.c1} 50%, ${combo.c2} 50%)`
                              }}
                            />
                            <span className="truncate font-semibold">{combo.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* 12 3D Typography Styles + Optional 3D Title Input */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="prompt-title-3d-input"
                        className="text-[11px] font-bold text-[var(--studio-accent-cyan)]"
                      >
                        អក្សរ 3D ធំៗលើវីដេអូ (១២ ស្ទាយ៍ · ទទេក៏បាន)
                      </label>
                      <select
                        aria-label="3D Typography Style"
                        value={typography3DStyle}
                        onChange={(e) => setTypography3DStyle(e.target.value as Typography3DStyleId)}
                        className="studio-input rounded-lg border px-2 py-1 text-[11px] font-bold"
                      >
                        {TYPOGRAPHY_3D_STYLES.map((st) => (
                          <option key={st.id} value={st.id}>
                            {st.label} ({st.tag})
                          </option>
                        ))}
                      </select>
                    </div>

                    <input
                      id="prompt-title-3d-input"
                      type="text"
                      value={title3DText}
                      onChange={(e) => {
                        const next = e.target.value;
                        setTitle3DText(next);
                        if (next.trim() && typography3DStyle === "none") {
                          setTypography3DStyle("neon_3d");
                        }
                      }}
                      placeholder="វាយអក្សរចំណងជើង 3D (ឧ. GENESYS, GTPC STEEL, J.K STUDIO) ទទេតាមលំនាំដើម..."
                      className="w-full studio-input rounded-lg border px-3 py-2 text-xs"
                    />

                    {typography3DStyle !== "none" && title3DText.trim() && (
                      <div className="rounded-lg overflow-hidden border border-[var(--studio-border)] bg-slate-950">
                        <canvas ref={typoPreviewRef} width={480} height={88} className="w-full h-16 object-contain" />
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Multi-Photo Storyboard + Custom Performer/Video/Audio */}
            <div className="border-t border-[var(--studio-border)] pt-3.5 space-y-2.5">
              <span className="block text-xs font-bold text-[var(--studio-accent-gold)]">
                បញ្ចូលរូបផលិតផល/ឈុត (រហូតដល់ ៤ រូប), វីដេអូ ឬភ្លេងផ្ទាល់ខ្លួន៖
              </span>

              <div className="grid grid-cols-2 gap-2">
                <label className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg studio-input hover:border-cyan-400/60 border text-xs font-semibold cursor-pointer truncate">
                  <Images className="w-3.5 h-3.5 text-[var(--studio-accent-cyan)] shrink-0" />
                  <span className="truncate">
                    {customSceneImages.length > 0
                      ? `រូបឈុត (${customSceneImages.length}/4)`
                      : "រូបផលិតផល/ឈុត (១-៤)"}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handleSceneImagesUpload}
                    className="hidden"
                  />
                </label>

                <label className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg studio-input hover:border-cyan-400/60 border text-xs font-semibold cursor-pointer truncate">
                  <ImagePlus className="w-3.5 h-3.5 text-[var(--studio-accent-gold)] shrink-0" />
                  <span className="truncate">{customPerformerName || "រូបតួអង្គ"}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handlePerformerUpload}
                    className="hidden"
                  />
                </label>

                <label className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg studio-input hover:border-cyan-400/60 border text-xs font-semibold cursor-pointer truncate">
                  <Upload className="w-3.5 h-3.5 text-[var(--studio-accent-gold)] shrink-0" />
                  <span className="truncate">{customBackdropVideoName || "វីដេអូឆាក"}</span>
                  <input
                    type="file"
                    accept="video/*"
                    onChange={handleVideoClipUpload}
                    className="hidden"
                  />
                </label>

                <label className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg studio-input hover:border-cyan-400/60 border text-xs font-semibold cursor-pointer truncate">
                  <Music className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span className="truncate">{customAudioFile?.name || "ភ្លេង MP3/WAV"}</span>
                  <input
                    type="file"
                    accept="audio/*"
                    onChange={handleAudioUpload}
                    className="hidden"
                  />
                </label>
              </div>

              {customSceneImages.length > 0 && (
                <div className="grid grid-cols-4 gap-2 pt-1">
                  {customSceneImages.map((img, idx) => (
                    <div
                      key={`${img.url}-${idx}`}
                      className="relative rounded-lg overflow-hidden border border-[var(--studio-border)] h-14 bg-slate-950"
                    >
                      <img src={img.url} alt={img.name} className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() =>
                          setCustomSceneImages((prev) => prev.filter((_, i) => i !== idx))
                        }
                        aria-label={`Remove scene photo ${idx + 1}`}
                        className="absolute top-0.5 right-0.5 p-0.5 rounded bg-slate-950/80 text-white hover:text-rose-400 cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {(customPerformerUrl || customBackdropVideoUrl || customAudioFile) && (
                <div className="flex flex-wrap gap-2 text-[11px] text-[var(--studio-muted)]">
                  {customPerformerUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        setCustomPerformerUrl("");
                        setCustomPerformerName("");
                      }}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded studio-surface-2 border cursor-pointer"
                    >
                      <X className="w-3 h-3" /> ដករូបតួអង្គ
                    </button>
                  )}
                  {customBackdropVideoUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        setCustomBackdropVideoFile(null);
                        setCustomBackdropVideoUrl("");
                        setCustomBackdropVideoName("");
                      }}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded studio-surface-2 border cursor-pointer"
                    >
                      <X className="w-3 h-3" /> ដកវីដេអូឆាក
                    </button>
                  )}
                  {customAudioFile && (
                    <button
                      type="button"
                      onClick={() => setCustomAudioFile(null)}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded studio-surface-2 border cursor-pointer"
                    >
                      <X className="w-3 h-3" /> ដកភ្លេងផ្ទាល់ខ្លួន
                    </button>
                  )}
                </div>
              )}
            </div>

            {error && (
              <div className="rounded-xl bg-rose-950/60 border border-rose-400/40 px-3.5 py-2.5 text-xs text-rose-200">
                {error}
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                onClick={handlePreviewPlan}
                disabled={isPreviewingPlan || isGenerating || !prompt.trim()}
                className="sm:w-2/5 flex items-center justify-center gap-1.5 py-3 px-3.5 rounded-xl border studio-surface-2 font-bold text-xs text-[var(--studio-accent-cyan)] hover:border-cyan-400/60 transition-all cursor-pointer disabled:opacity-55 whitespace-nowrap"
              >
                {isPreviewingPlan ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>កំពុងវិភាគ...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5 text-[var(--studio-accent-gold)]" />
                    <span>វិភាគឈុត AI មុន</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleGenerate}
                disabled={isGenerating}
                className="sm:flex-1 flex items-center justify-center gap-2 py-3 px-5 rounded-xl bg-gradient-to-r from-cyan-400 via-sky-400 to-amber-400 hover:brightness-105 text-slate-950 font-extrabold text-sm shadow-sm transition-all cursor-pointer disabled:opacity-60"
              >
                {isGenerating ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>កំពុងផលិត... ({progress?.pct ?? 0}%)</span>
                  </>
                ) : (
                  <>
                    <Clapperboard className="w-4 h-4" />
                    <span>បង្កើតវីដេអូតាម Prompt</span>
                  </>
                )}
              </button>
            </div>

            {progress && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs text-[var(--studio-accent-cyan)]">
                  <span>{progress.msg}</span>
                  <span className="font-mono font-bold text-[var(--studio-accent-gold)] tabular-nums">
                    {progress.pct}%
                  </span>
                </div>
                <div className="h-2 w-full rounded-full studio-input overflow-hidden border">
                  <div
                    className="h-full bg-gradient-to-r from-cyan-400 to-amber-400 transition-all duration-300"
                    style={{ width: `${progress.pct}%` }}
                  />
                </div>
              </div>
            )}
          </section>

          {/* Right Video Preview & Interactive AI Shot Director Column */}
          <section className="lg:col-span-7 space-y-5">
            <div className="studio-surface border rounded-2xl p-4 sm:p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Video className="w-4 h-4 text-[var(--studio-accent-gold)]" />
                  <h2 className="text-sm font-bold text-[var(--studio-text)]">
                    លទ្ធផលវីដេអូពិត (Real Prompt Video Monitor)
                  </h2>
                </div>
                {result && (
                  <span className="text-xs font-mono text-[var(--studio-accent-gold)] tabular-nums">
                    {result.totalDuration.toFixed(1)}s • {result.plan.bpm} BPM
                  </span>
                )}
              </div>

              {result ? (
                <div className="space-y-4">
                  <div className="studio-media-stage rounded-xl overflow-hidden bg-black border border-[var(--studio-border)] flex items-center justify-center">
                    <video
                      key={result.videoUrl}
                      src={result.videoUrl}
                      controls
                      autoPlay
                      loop
                      playsInline
                      className="w-full max-h-[440px] object-contain"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={handleDownloadVideo}
                      className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs cursor-pointer"
                    >
                      <Download className="w-4 h-4" />
                      <span>
                        ទាញយកវីដេអូ ({result.mimeType === "video/mp4" ? ".MP4 HD" : ".WebM HD"})
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        onSendToTimeline(
                          result.videoUrl,
                          result.totalDuration,
                          result.plan.titleKhmer || "Prompt_Video_100"
                        )
                      }
                      className="flex items-center gap-2 px-4 py-2.5 rounded-xl studio-surface-2 border text-[var(--studio-text)] hover:border-cyan-400/60 font-bold text-xs cursor-pointer"
                    >
                      <Send className="w-4 h-4 text-[var(--studio-accent-cyan)]" />
                      <span>បញ្ជូនវីដេអូចូល J.K StudioAi Timeline</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="studio-media-stage h-[300px] rounded-xl border border-dashed border-[var(--studio-border)] flex flex-col items-center justify-center text-center px-6 space-y-3">
                  <Film className="w-10 h-10 text-cyan-400/70" />
                  <p className="text-sm font-semibold text-slate-200">
                    វីដេអូដែលអ្នកបង្កើតនឹងបង្ហាញនៅទីនេះភ្លាមៗ
                  </p>
                  <p className="text-xs text-slate-400 max-w-md">
                    វាយ Prompt ឬផ្ញើផលិតផលពី GTPC Catalog បន្ថែមរូបភាព ១–៤ សន្លឹក ឬចុច “វិភាគឈុត AI មុន” ដើម្បីកែសម្រួលប្លង់នីមួយៗមុន Render។
                  </p>
                </div>
              )}
            </div>

            {(draftPlan || result?.plan) && (() => {
              const activePlan = draftPlan || result!.plan;
              return (
                <div className="studio-surface border rounded-2xl p-4 sm:p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-[var(--studio-accent-gold)]">
                    <div className="flex items-center gap-2">
                      <Sparkles className="w-4 h-4" />
                      <span>
                        {draftPlan ? "ផែនការឈុត AI (អាចកែសម្រួលមុន Render)" : "ផែនការដឹកនាំដោយ AI"}
                      </span>
                    </div>
                  </div>
                  <p className="text-sm text-[var(--studio-text)]">{activePlan.directorSummaryKhmer}</p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                    {activePlan.shots.map((shot, idx) => (
                      <div
                        key={shot.id || idx}
                        className="studio-input rounded-xl border p-3 text-xs space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-extrabold text-[var(--studio-accent-gold)] tabular-nums">
                            SHOT {idx + 1} · {shot.action}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <input
                              type="number"
                              min={1.5}
                              max={12}
                              step={0.5}
                              aria-label={`Shot ${idx + 1} duration`}
                              value={shot.durationSec}
                              onChange={(e) =>
                                updateDraftShot(idx, { durationSec: Number(e.target.value) || 3 })
                              }
                              className="w-14 studio-surface rounded border px-1.5 py-0.5 text-center font-mono text-[11px] tabular-nums"
                            />
                            <span className="text-[11px] text-[var(--studio-muted)]">s</span>
                          </div>
                        </div>

                        <select
                          aria-label={`Shot ${idx + 1} camera style`}
                          value={shot.cameraStyle}
                          onChange={(e) =>
                            updateDraftShot(idx, {
                              cameraStyle: e.target.value as PromptCameraStyle
                            })
                          }
                          className="w-full studio-surface rounded border px-2 py-1 text-[11px]"
                        >
                          <option value="stage_wide_sweeps">Wide Architectural / Stage Sweep</option>
                          <option value="close_up_glamour">Close-Up Detail Glamour</option>
                          <option value="tracking_run_pan">Smooth Tracking Pan</option>
                          <option value="beat_pump_zoom">Beat Zoom Push</option>
                          <option value="handheld_club_shake">Handheld Dynamic</option>
                        </select>

                        <input
                          type="text"
                          value={shot.captionKhmer || ""}
                          onChange={(e) =>
                            updateDraftShot(idx, { captionKhmer: e.target.value })
                          }
                          placeholder={`អក្សររត់ Shot ${idx + 1} (ទទេក៏បាន)...`}
                          className="w-full studio-surface rounded border px-2 py-1 text-[11px]"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}
          </section>
        </div>
      )}
    </div>
  );
};
