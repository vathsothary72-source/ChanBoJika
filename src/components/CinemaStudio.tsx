import React, { useEffect, useState } from "react";
import {
  AudioLines,
  Clapperboard,
  Cpu,
  Download,
  FileJson,
  Film,
  Loader2,
  Mic,
  Pause,
  Play,
  RefreshCw,
  Send,
  Sliders,
  Smile,
  Sparkles,
  Square,
  Terminal,
  Trash2,
  Upload,
  Volume2,
  Waves
} from "lucide-react";
import {
  AiEngineId,
  BrandConfig,
  CinemaEmotionMode,
  EraRealmId,
  LipSyncEngineId,
  LocalAiEndpointsConfig,
  LocalAiVideoModel,
  LocalTtsEngineId,
  RealAudioTrackLayer,
  Scene,
  TalkingObjectEmotion
} from "../types";
import { AiEngineSelector } from "./AiEngineSelector";
import { HybridFilmDirectorPanel } from "./HybridFilmDirectorPanel";
import { getStoredAiEngine, setStoredAiEngine } from "../utils/aiRegistry";
import { CHARACTERS } from "../data/characters";
import { ACTOR_GALLERY_CHOICES } from "../data/studioAssets";
import { downloadFile, formatDisplayTime } from "../utils/audio";
import { mixRealAudioTracksToWav } from "../utils/cinemaFoleyEngine";
import { useOwnerMode } from "../utils/ownerContext";
import {
  buildLipSyncComfyWorkflow,
  buildVideoWorkflowForModel,
  DEFAULT_LOCAL_AI_ENDPOINTS,
  downloadComfyWorkflowJson,
  downloadLocalAiLauncherBat,
  LocalAiStatusResult,
  pingLocalAiServers,
  pollComfyHistory,
  submitComfyWorkflow,
  synthesizeWithLocalTts,
  uploadFileToComfyUi
} from "../utils/localAiClient";
import {
  analyzeTalkingObjectImage,
  fileToOptimizedDataUrl,
  generateTalkingObjectVideo
} from "../utils/talkingObjectGenerator";
import { generatePromptVideo } from "../utils/promptVideoGenerator";

interface CinemaStudioProps {
  brandConfig: BrandConfig;
  onSendVideoToTimeline: (videoUrl: string, durationSec: number, title: string) => void;
  onSendAudioToTimeline: (
    audioUrl: string,
    durationSec: number,
    title: string,
    targetTrack?: "audio" | "music"
  ) => void;
  onSendStoryboardScenes?: (
    scenes: Scene[],
    title?: string,
    synopsis?: string,
    eraRealm?: EraRealmId
  ) => void;
  selectedAiEngine?: AiEngineId;
  onChangeAiEngine?: (engine: AiEngineId) => void;
}

type CinemaSection = "hybrid_film" | "t2v_i2v" | "lipsync" | "voice_foley";

const MOTION_PRESETS = [
  {
    id: "walk",
    khmerLabel: "ដើរទៅមុខ (Walk)",
    promptEn: "character walking forward confidently toward camera, natural stride, fabric swaying"
  },
  {
    id: "fly",
    khmerLabel: "ហោះលើមេឃ (Celestial Fly)",
    promptEn: "character floating and flying smoothly through dramatic clouds with wind blowing cape"
  },
  {
    id: "fight",
    khmerLabel: "វាយគ្នាក្បាច់គុន (Martial Combat)",
    promptEn: "dynamic martial arts sword combat sequence, sparks flying, fast cinematic tracking camera"
  },
  {
    id: "turn",
    khmerLabel: "ងាកមុខយឺតៗ (Slow Turn)",
    promptEn: "dramatic slow motion head turn looking into lens, subtle wind in hair, rim lighting"
  },
  {
    id: "custom",
    khmerLabel: "ផ្ទាល់ខ្លួន (Custom)",
    promptEn: ""
  }
];

export const CinemaStudio: React.FC<CinemaStudioProps> = ({
  brandConfig,
  onSendVideoToTimeline,
  onSendAudioToTimeline,
  onSendStoryboardScenes,
  selectedAiEngine,
  onChangeAiEngine
}) => {
  const { isOwnerUnlocked, showDevToolsInStudio } = useOwnerMode();
  const showLocalGpuControls = isOwnerUnlocked && showDevToolsInStudio;
  const [localAiEngine, setLocalAiEngine] = useState<AiEngineId>(() => getStoredAiEngine());
  const activeAiEngine = selectedAiEngine ?? localAiEngine;
  const handleEngineChange = (next: AiEngineId) => {
    setStoredAiEngine(next);
    setLocalAiEngine(next);
    onChangeAiEngine?.(next);
  };
  const [activeSection, setActiveSection] = useState<CinemaSection>("hybrid_film");

  // Local AI Endpoints & Live Status
  const [endpoints, setEndpoints] = useState<LocalAiEndpointsConfig>(DEFAULT_LOCAL_AI_ENDPOINTS);
  const [showEndpointEditor, setShowEndpointEditor] = useState(false);
  const [showSetupGuide, setShowSetupGuide] = useState(false);
  const [isPinging, setIsPinging] = useState(false);
  const [status, setStatus] = useState<LocalAiStatusResult>({
    comfyOnline: false,
    comfyMode: "offline",
    f5TtsOnline: false,
    xttsOnline: false
  });

  const refreshServerStatus = async () => {
    setIsPinging(true);
    try {
      const res = await pingLocalAiServers(endpoints);
      setStatus(res);
    } catch {
      setStatus({ comfyOnline: false, f5TtsOnline: false, xttsOnline: false });
    } finally {
      setIsPinging(false);
    }
  };

  useEffect(() => {
    void refreshServerStatus();
  }, []);

  // =========================================================================
  // PILLAR 1: Real Motion Video (ComfyUI + Wan 2.1 / HunyuanVideo)
  // =========================================================================
  const [videoModel, setVideoModel] = useState<LocalAiVideoModel>("wan21_i2v");
  const [motionPresetId, setMotionPresetId] = useState<string>("custom");
  const [videoPrompt, setVideoPrompt] = useState<string>("");
  const [characterImageUrl, setCharacterImageUrl] = useState<string | null>(null);
  const [characterImageFile, setCharacterImageFile] = useState<File | null>(null);
  const [videoResolution, setVideoResolution] = useState<"832x480" | "480x832" | "1280x720">("832x480");
  const [videoSteps, setVideoSteps] = useState<number>(24);
  const [isGeneratingMotion, setIsGeneratingMotion] = useState(false);
  const [motionProgressPct, setMotionProgressPct] = useState(0);
  const [motionProgressMsg, setMotionProgressMsg] = useState("");
  const [motionResult, setMotionResult] = useState<{
    url: string;
    durationSec: number;
    title: string;
    source: "comfyui" | "browser_preview";
  } | null>(null);
  const [motionError, setMotionError] = useState<string | null>(null);

  const urlToDataUrlAndFile = async (assetUrl: string, filename: string) => {
    const resp = await fetch(assetUrl);
    const blob = await resp.blob();
    const file = new File([blob], filename, { type: blob.type || "image/jpeg" });
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ""));
      reader.onerror = () => reject(new Error("Failed to read preset actor image"));
      reader.readAsDataURL(blob);
    });
    return { file, dataUrl };
  };

  const handleSelectPresetCharacter = async (choice: { id: string; label: string; url: string }) => {
    try {
      const { file, dataUrl } = await urlToDataUrlAndFile(choice.url, `${choice.id}.jpg`);
      setCharacterImageFile(file);
      setCharacterImageUrl(dataUrl);
    } catch {
      setCharacterImageUrl(choice.url);
    }
  };

  const handleSelectPresetLipFace = async (choice: { id: string; label: string; url: string }) => {
    try {
      const { file, dataUrl } = await urlToDataUrlAndFile(choice.url, `${choice.id}.jpg`);
      setLipFaceFile(file);
      setLipFaceImageUrl(dataUrl);
    } catch {
      setLipFaceImageUrl(choice.url);
    }
  };

  const handleUploadCharacterImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCharacterImageFile(file);
    const { dataUrl } = await fileToOptimizedDataUrl(file, 1024);
    setCharacterImageUrl(dataUrl);
  };

  const getVideoDimensions = () => {
    const [w, h] = videoResolution.split("x").map(Number);
    return { width: w || 832, height: h || 480 };
  };

  const handleGenerateRealMotion = async () => {
    setMotionError(null);
    setIsGeneratingMotion(true);
    setMotionProgressPct(8);
    setMotionProgressMsg("កំពុងភ្ជាប់ទៅ Local AI Cinema Engine...");

    const presetMeta = MOTION_PRESETS.find((p) => p.id === motionPresetId);
    const combinedPrompt = [videoPrompt.trim(), presetMeta?.promptEn || ""]
      .filter(Boolean)
      .join(", ");
    const { width, height } = getVideoDimensions();

    try {
      const liveCheck = await pingLocalAiServers(endpoints);
      setStatus(liveCheck);

      if (liveCheck.comfyOnline) {
        const connMode = liveCheck.comfyMode || "server_proxy";
        let uploadedName = "character_input.png";
        if (videoModel === "wan21_i2v" && characterImageUrl) {
          setMotionProgressPct(18);
          setMotionProgressMsg("កំពុងផ្ញើរូបតួអង្គទៅ ComfyUI...");
          uploadedName = await uploadFileToComfyUi(
            endpoints.comfyUrl,
            characterImageUrl,
            characterImageFile?.name || "character.png",
            connMode
          );
        }

        const workflow = buildVideoWorkflowForModel({
          model: videoModel,
          prompt: combinedPrompt,
          uploadedImageFilename: uploadedName,
          width,
          height,
          frames: 81,
          steps: videoSteps
        });

        setMotionProgressPct(28);
        setMotionProgressMsg(`កំពុងបញ្ជូន ${videoModel.toUpperCase()} ទៅ ComfyUI GPU...`);
        const promptId = await submitComfyWorkflow(endpoints.comfyUrl, workflow, connMode);

        const output = await pollComfyHistory(
          endpoints.comfyUrl,
          promptId,
          (pct, msg) => {
            setMotionProgressPct(pct);
            setMotionProgressMsg(msg);
          },
          connMode
        );

        setMotionProgressPct(100);
        setMotionProgressMsg("ComfyUI បាន Render វីដេអូចលនាពិតរួចរាល់!");
        setMotionResult({
          url: output.viewUrl,
          durationSec: 5.0,
          title: `Cinema_${videoModel}_${Date.now().toString().slice(-4)}`,
          source: "comfyui"
        });
      } else {
        if (!combinedPrompt) {
          throw new Error("សូមសរសេរពាក្យបញ្ជាសកម្មភាពឈុតកុន ឬជ្រើសរើសចលនាជាមុនសិន!");
        }
        setMotionProgressMsg("ComfyUI 127.0.0.1:8188 មិនទាន់បើក — កំពុងបង្កើត Cinema Preview ជំនួស...");
        const preview = await generatePromptVideo({
          prompt: combinedPrompt,
          durationSec: 8,
          cinemaFormat: width < height ? "vertical_916" : "widescreen_169",
          audioMode: "auto",
          customPerformerUrl: characterImageUrl || undefined,
          brandConfig,
          onProgress: (pct, msg) => {
            setMotionProgressPct(pct);
            setMotionProgressMsg(msg);
          }
        });
        setMotionResult({
          url: preview.videoUrl,
          durationSec: preview.totalDuration,
          title: preview.plan.titleKhmer || "Cinema Motion Preview",
          source: "browser_preview"
        });
      }
    } catch (err) {
      setMotionError(err instanceof Error ? err.message : "បរាជ័យក្នុងការបង្កើតវីដេអូ");
    } finally {
      setIsGeneratingMotion(false);
    }
  };

  const handleDownloadVideoWorkflowJson = () => {
    const presetMeta = MOTION_PRESETS.find((p) => p.id === motionPresetId);
    const combinedPrompt = [videoPrompt.trim(), presetMeta?.promptEn || ""]
      .filter(Boolean)
      .join(", ");
    const { width, height } = getVideoDimensions();
    const workflow = buildVideoWorkflowForModel({
      model: videoModel,
      prompt: combinedPrompt,
      uploadedImageFilename: characterImageFile?.name || "character_input.png",
      width,
      height,
      frames: 81,
      steps: videoSteps
    });
    downloadComfyWorkflowJson(workflow, `jk_studio_${videoModel}_workflow.json`);
  };

  // =========================================================================
  // PILLAR 2: Khmer Lip-Sync & Expression (Wav2Lip / SadTalker / LivePortrait)
  // =========================================================================
  const [lipEngine, setLipEngine] = useState<LipSyncEngineId>("liveportrait");
  const [lipFaceImageUrl, setLipFaceImageUrl] = useState<string | null>(null);
  const [lipFaceFile, setLipFaceFile] = useState<File | null>(null);
  const [lipDialogueText, setLipDialogueText] = useState<string>("");
  const [lipCharacterId, setLipCharacterId] = useState<string>("piseth");
  const [lipEmotion, setLipEmotion] = useState<CinemaEmotionMode>("heroic");
  const [lipExpressionScale, setLipExpressionScale] = useState<number>(1.0);
  const [lipCustomAudioFile, setLipCustomAudioFile] = useState<File | null>(null);
  const [isGeneratingLipSync, setIsGeneratingLipSync] = useState(false);
  const [lipProgressPct, setLipProgressPct] = useState(0);
  const [lipProgressMsg, setLipProgressMsg] = useState("");
  const [lipResult, setLipResult] = useState<{
    url: string;
    durationSec: number;
    title: string;
    source: "comfyui" | "browser_preview";
  } | null>(null);
  const [lipError, setLipError] = useState<string | null>(null);

  const handleUploadLipFace = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLipFaceFile(file);
    const { dataUrl } = await fileToOptimizedDataUrl(file, 1024);
    setLipFaceImageUrl(dataUrl);
  };

  // =========================================================================
  // PILLAR 3: Natural Khmer Voice & Real Multi-Track Audio Mixer
  // =========================================================================
  const [ttsEngine, setTtsEngine] = useState<LocalTtsEngineId>("f5_tts");
  const [ttsCharacterId, setTtsCharacterId] = useState<string>("sreymom");
  const [ttsEmotion, setTtsEmotion] = useState<CinemaEmotionMode>("crying");
  const [ttsScript, setTtsScript] = useState<string>("");
  const [refVoiceName, setRefVoiceName] = useState<string>("");
  const [refVoiceBase64, setRefVoiceBase64] = useState<string>("");
  const [voiceGain, setVoiceGain] = useState<number>(1.05);
  const [realAudioTracks, setRealAudioTracks] = useState<RealAudioTrackLayer[]>([]);
  const [isRecordingTrack, setIsRecordingTrack] = useState<boolean>(false);
  const [trackRecSeconds, setTrackRecSeconds] = useState<number>(0);
  const trackRecorderRef = React.useRef<MediaRecorder | null>(null);
  const trackRecChunksRef = React.useRef<BlobPart[]>([]);
  const trackRecTimerRef = React.useRef<number | null>(null);
  const [playingTrackId, setPlayingTrackId] = useState<string | null>(null);
  const previewTrackAudioRef = React.useRef<HTMLAudioElement | null>(null);

  const [isGeneratingVoice, setIsGeneratingVoice] = useState(false);
  const [isMixingFoley, setIsMixingFoley] = useState(false);
  const [synthesizedVoice, setSynthesizedVoice] = useState<{
    audioUrl: string;
    audioBlob: Blob;
    engineLabel: string;
  } | null>(null);
  const [mixedCinemaAudio, setMixedCinemaAudio] = useState<{
    audioUrl: string;
    audioBlob: Blob;
    durationSec: number;
    title: string;
  } | null>(null);
  const [voiceError, setVoiceError] = useState<string | null>(null);

  const handleUploadRefVoice = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setRefVoiceName(file.name);
    const reader = new FileReader();
    reader.onload = () => setRefVoiceBase64(String(reader.result || ""));
    reader.readAsDataURL(file);
  };

  const addAudioFileToTracks = (file: Blob, name: string, sourceType: "upload" | "mic") => {
    const url = URL.createObjectURL(file);
    const probe = new Audio(url);
    const appendTrack = (dur: number) => {
      const layer: RealAudioTrackLayer = {
        id: `track-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name,
        sourceType,
        blob: file,
        url,
        durationSec: dur,
        volume: 0.65,
        offsetSec: 0,
        loop: sourceType === "upload",
        enabled: true
      };
      setRealAudioTracks((prev) => [...prev, layer]);
    };
    probe.onloadedmetadata = () => {
      const d = Number.isFinite(probe.duration) && probe.duration > 0 ? probe.duration : 5;
      appendTrack(Number(d.toFixed(2)));
    };
    probe.onerror = () => appendTrack(5);
    probe.src = url;
  };

  const handleUploadRealAudioTracks = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    files.forEach((f) => addAudioFileToTracks(f, f.name, "upload"));
    e.target.value = "";
  };

  const handleStartTrackMicRecording = async () => {
    setVoiceError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      trackRecChunksRef.current = [];
      rec.ondataavailable = (ev) => {
        if (ev.data.size > 0) trackRecChunksRef.current.push(ev.data);
      };
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(trackRecChunksRef.current, { type: "audio/webm" });
        addAudioFileToTracks(blob, `Mic_Recording_${new Date().toLocaleTimeString()}.webm`, "mic");
      };
      rec.start(200);
      trackRecorderRef.current = rec;
      setIsRecordingTrack(true);
      setTrackRecSeconds(0);
      trackRecTimerRef.current = window.setInterval(() => {
        setTrackRecSeconds((s) => s + 1);
      }, 1000);
    } catch {
      setVoiceError("មិនអាចបើកមីក្រូហ្វូនបានទេ សូមអនុញ្ញាត Microphone ក្នុង Browser!");
    }
  };

  const handleStopTrackMicRecording = () => {
    if (trackRecTimerRef.current) {
      clearInterval(trackRecTimerRef.current);
      trackRecTimerRef.current = null;
    }
    if (trackRecorderRef.current && trackRecorderRef.current.state !== "inactive") {
      trackRecorderRef.current.stop();
    }
    setIsRecordingTrack(false);
  };

  const handleTogglePlayTrack = async (layer: RealAudioTrackLayer) => {
    if (playingTrackId === layer.id) {
      previewTrackAudioRef.current?.pause();
      setPlayingTrackId(null);
      return;
    }
    if (previewTrackAudioRef.current) {
      previewTrackAudioRef.current.pause();
    }
    const aud = new Audio(layer.url);
    aud.volume = Math.min(1, layer.volume);
    aud.onended = () => setPlayingTrackId(null);
    await aud.play().catch(() => {});
    previewTrackAudioRef.current = aud;
    setPlayingTrackId(layer.id);
  };

  const handleGenerateKhmerVoice = async () => {
    if (!ttsScript.trim()) return;
    setVoiceError(null);
    setIsGeneratingVoice(true);
    try {
      const res = await synthesizeWithLocalTts({
        endpoints,
        engine: ttsEngine,
        text: ttsScript.trim(),
        emotion: ttsEmotion,
        characterId: ttsCharacterId,
        refAudioBase64: refVoiceBase64 || undefined
      });
      setSynthesizedVoice({
        audioUrl: res.audioUrl,
        audioBlob: res.audioBlob,
        engineLabel: res.engineLabel
      });
    } catch (err) {
      setVoiceError(err instanceof Error ? err.message : "បរាជ័យក្នុងការសំយោគសំឡេង");
    } finally {
      setIsGeneratingVoice(false);
    }
  };

  const handleMixCinemaAudio = async () => {
    setVoiceError(null);
    setIsMixingFoley(true);
    try {
      let baseVoiceBlob = synthesizedVoice?.audioBlob || null;
      if (!baseVoiceBlob && ttsScript.trim()) {
        const res = await synthesizeWithLocalTts({
          endpoints,
          engine: ttsEngine,
          text: ttsScript.trim(),
          emotion: ttsEmotion,
          characterId: ttsCharacterId,
          refAudioBase64: refVoiceBase64 || undefined
        });
        baseVoiceBlob = res.audioBlob;
        setSynthesizedVoice({
          audioUrl: res.audioUrl,
          audioBlob: res.audioBlob,
          engineLabel: res.engineLabel
        });
      }

      const mixed = await mixRealAudioTracksToWav({
        voiceBlob: baseVoiceBlob,
        tracks: realAudioTracks,
        emotion: ttsEmotion,
        voiceGain,
        minDurationSec: 4
      });

      const activeCount = realAudioTracks.filter((l) => l.enabled).length;
      setMixedCinemaAudio({
        audioUrl: mixed.audioUrl,
        audioBlob: mixed.audioBlob,
        durationSec: mixed.duration,
        title: `CinemaMaster_${ttsEmotion}_${activeCount}Tracks`
      });
    } catch (err) {
      setVoiceError(err instanceof Error ? err.message : "Mix សំឡេងមិនបានសម្រេច");
    } finally {
      setIsMixingFoley(false);
    }
  };

  const handleRunLipSync = async () => {
    setLipError(null);
    if (!lipFaceImageUrl) {
      setLipError("សូមជ្រើសរើសរូបតួអង្គជាមុនសិន!");
      return;
    }

    if (!lipCustomAudioFile && !mixedCinemaAudio?.audioBlob && !lipDialogueText.trim()) {
      setLipError("សូមវាយពាក្យនិយាយខ្មែរ ឬ Upload សំឡេងជាមុនសិន!");
      return;
    }

    setIsGeneratingLipSync(true);
    setLipProgressPct(10);
    setLipProgressMsg("កំពុងរៀបចំសំឡេងខ្មែរ និងផ្ទៃមុខតួអង្គ...");

    try {
      let resolvedLipFaceFile = lipFaceFile;
      let resolvedLipFaceDataUrl = lipFaceImageUrl;
      if (!resolvedLipFaceFile || !resolvedLipFaceDataUrl.startsWith("data:")) {
        const converted = await urlToDataUrlAndFile(
          lipFaceImageUrl,
          lipFaceFile?.name || "lip_actor.jpg"
        );
        resolvedLipFaceFile = resolvedLipFaceFile || converted.file;
        resolvedLipFaceDataUrl = converted.dataUrl;
      }
      const liveCheck = await pingLocalAiServers(endpoints);
      setStatus(liveCheck);

      // Prepare Khmer audio blob (uploaded OR mixed Master OR fresh TTS)
      let audioFileToUse: File | null = lipCustomAudioFile;
      if (!audioFileToUse) {
        if (mixedCinemaAudio?.audioBlob) {
          audioFileToUse = new File([mixedCinemaAudio.audioBlob], "khmer_cinema_mix.wav", {
            type: "audio/wav"
          });
        } else {
          setLipProgressPct(22);
          setLipProgressMsg("កំពុងសំយោគសំឡេងខ្មែរសម្រាប់មាត់តួអង្គ...");
          const tts = await synthesizeWithLocalTts({
            endpoints,
            engine: ttsEngine,
            text: lipDialogueText.trim(),
            emotion: lipEmotion,
            characterId: lipCharacterId
          });
          audioFileToUse = new File([tts.audioBlob], "khmer_speech.wav", {
            type: "audio/wav"
          });
        }
      }

      if (liveCheck.comfyOnline) {
        const connMode = liveCheck.comfyMode || "server_proxy";
        setLipProgressPct(35);
        setLipProgressMsg(`កំពុងផ្ញើរូបភាព និងសំឡេងទៅ ComfyUI (${lipEngine})...`);
        const uploadedImg = await uploadFileToComfyUi(
          endpoints.comfyUrl,
          resolvedLipFaceDataUrl,
          resolvedLipFaceFile.name,
          connMode
        );

        const audioBase64 = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ""));
          reader.onerror = () => reject(new Error("Audio read failed"));
          reader.readAsDataURL(audioFileToUse!);
        });

        const uploadedAudio = await uploadFileToComfyUi(
          endpoints.comfyUrl,
          audioBase64,
          audioFileToUse.name,
          connMode
        );

        const workflow = buildLipSyncComfyWorkflow({
          engine: lipEngine,
          uploadedImageFilename: uploadedImg,
          uploadedAudioFilename: uploadedAudio,
          expressionIntensity: lipExpressionScale
        });

        const promptId = await submitComfyWorkflow(endpoints.comfyUrl, workflow, connMode);
        const output = await pollComfyHistory(
          endpoints.comfyUrl,
          promptId,
          (pct, msg) => {
            setLipProgressPct(pct);
            setLipProgressMsg(msg);
          },
          connMode
        );

        setLipProgressPct(100);
        setLipProgressMsg("Lip-Sync ComfyUI រួចរាល់!");
        setLipResult({
          url: output.viewUrl,
          durationSec: 6.0,
          title: `LipSync_${lipEngine}_${Date.now().toString().slice(-4)}`,
          source: "comfyui"
        });
      } else {
        setLipProgressPct(35);
        setLipProgressMsg("ComfyUI មិនទាន់បើក — កំពុងបង្កើត Lip-Sync Preview លើ Browser...");

        const emotionMap: Record<CinemaEmotionMode, TalkingObjectEmotion> = {
          normal: "chill",
          excited: "excited",
          crying: "dramatic",
          heroic: "dramatic",
          whisper: "chill"
        };

        const { analysis } = await analyzeTalkingObjectImage(
          resolvedLipFaceFile,
          `Human portrait character expressing ${lipEmotion} emotion`,
          lipDialogueText
        );
        analysis.emotion = emotionMap[lipEmotion] || analysis.emotion;

        const rendered = await generateTalkingObjectVideo({
          imageDataUrl: resolvedLipFaceDataUrl,
          analysis,
          spokenText: lipDialogueText,
          voiceCharacterId: lipCharacterId,
          customAudioFile: audioFileToUse,
          showSubtitles: true,
          brandConfig,
          onProgress: (pct, msg) => {
            setLipProgressPct(Math.max(40, pct));
            setLipProgressMsg(msg);
          }
        });

        setLipProgressPct(100);
        setLipResult({
          url: rendered.videoUrl,
          durationSec: rendered.totalDuration,
          title: `Khmer_LipSync_${Date.now().toString().slice(-4)}`,
          source: "browser_preview"
        });
      }
    } catch (err) {
      setLipError(err instanceof Error ? err.message : "បរាជ័យក្នុងការបង្កើត Lip-Sync");
    } finally {
      setIsGeneratingLipSync(false);
    }
  };

  const handleDownloadLipSyncWorkflowJson = () => {
    const workflow = buildLipSyncComfyWorkflow({
      engine: lipEngine,
      uploadedImageFilename: lipFaceFile?.name || "face_portrait.png",
      uploadedAudioFilename: lipCustomAudioFile?.name || "khmer_voice.wav",
      expressionIntensity: lipExpressionScale
    });
    downloadComfyWorkflowJson(workflow, `jk_studio_lipsync_${lipEngine}.json`);
  };

  return (
    <div className="space-y-6">
      {/* Top Local AI Connection & Engine Status Bar */}
      <section className="rounded-2xl bg-[#070E20] border border-cyan-400/25 p-4 md:p-5 shadow-[0_0_28px_rgba(6,182,212,0.12)]">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-cyan-500/25 to-purple-500/25 border border-cyan-400/50 flex items-center justify-center shrink-0">
                <Clapperboard className="w-5 h-5 text-amber-300" />
              </div>
              <div>
                <h1 className="text-base md:text-lg font-extrabold text-white tracking-wide">
                  មុខងារភាពយន្តពិត (Local Free AI Cinema Engine)
                </h1>
                <p className="text-xs text-slate-300">
                  ភ្ជាប់ ComfyUI (Wan 2.1 / HunyuanVideo / LivePortrait / Wav2Lip) + F5-TTS / XTTS-v2 + Audio Foley Mixer
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <AiEngineSelector
              value={activeAiEngine}
              onChange={handleEngineChange}
              taskHint={
                activeSection === "hybrid_film"
                  ? "director_storyboard"
                  : activeSection === "lipsync"
                    ? "vision_rig"
                    : "image_to_video"
              }
              compact
            />

            {showLocalGpuControls && (
              <>
                {/* ComfyUI Status */}
                <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#040814] border border-cyan-400/25 text-xs">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      status.comfyOnline ? "bg-emerald-400" : "bg-amber-400"
                    }`}
                  />
                  <span className="font-semibold text-slate-200">ComfyUI:</span>
                  <span className="font-mono tabular-nums text-[11px] text-cyan-300">
                    {status.comfyOnline
                      ? `ONLINE (${status.comfyVramTotalGb ?? "?"}GB)`
                      : "Offline (Preview/JSON Mode)"}
                  </span>
                </div>

                {/* F5-TTS / XTTS Status */}
                <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#040814] border border-cyan-400/25 text-xs">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      status.f5TtsOnline || status.xttsOnline ? "bg-emerald-400" : "bg-cyan-400"
                    }`}
                  />
                  <span className="font-semibold text-slate-200">Voice &amp; Foley:</span>
                  <span className="font-mono tabular-nums text-[11px] text-amber-300">
                    {status.f5TtsOnline
                      ? "F5-TTS Online"
                      : status.xttsOnline
                        ? "XTTS-v2 Online"
                        : "Khmer Neural + Foley Ready"}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={refreshServerStatus}
                  disabled={isPinging}
                  className="px-3 py-1.5 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/40 text-xs font-bold text-cyan-200 flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isPinging ? "animate-spin" : ""}`} />
                  <span>ស្កេន Local AI</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowEndpointEditor((v) => !v)}
                  className="px-3 py-1.5 rounded-xl bg-[#0B152C] hover:bg-[#122245] border border-slate-700 text-xs font-semibold text-slate-200 flex items-center gap-1.5 cursor-pointer"
                >
                  <Sliders className="w-3.5 h-3.5 text-amber-300" />
                  <span>កំណត់ Port API</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowSetupGuide((v) => !v)}
                  className="px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/45 text-xs font-bold text-amber-200 flex items-center gap-1.5 cursor-pointer"
                >
                  <Terminal className="w-3.5 h-3.5 text-amber-300" />
                  <span>របៀបភ្ជាប់ Local PC</span>
                </button>
              </>
            )}
          </div>
        </div>

        {showLocalGpuControls && showSetupGuide && (
          <div className="mt-4 pt-4 border-t border-cyan-400/20 bg-[#040916] rounded-xl p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-extrabold text-amber-300">
                  មគ្គុទ្ទេសក៍ភ្ជាប់កម្មវិធី Local AI ឥតគិតថ្លៃលើកុំព្យូទ័រផ្ទាល់ខ្លួន
                </h3>
                <p className="text-[11px] text-slate-300 mt-0.5">
                  បើក ComfyUI ជាមួយ Flag <code className="text-cyan-300">--enable-cors-header *</code> ដើម្បីឱ្យ Browser ភ្ជាប់ផ្ទាល់ទៅ GPU <code className="text-cyan-300">127.0.0.1:8188</code> បានភ្លាមៗ។
                </p>
              </div>
              <button
                type="button"
                onClick={downloadLocalAiLauncherBat}
                className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-orange-400 text-slate-950 text-xs font-extrabold flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>ទាញយក start_jk_comfyui_cors.bat</span>
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-[11px]">
              <div className="p-3 rounded-lg bg-[#081024] border border-cyan-400/20 space-y-1">
                <div className="font-bold text-cyan-300">១. Wan 2.1 &amp; HunyuanVideo</div>
                <div className="text-slate-300 font-mono">
                  python main.py --listen 127.0.0.1 --port 8188 --enable-cors-header *
                </div>
                <div className="text-slate-400">
                  ដាក់ File <code>wan2.1_i2v_480p_14B_fp8_e4m3fn.safetensors</code> ឬ <code>hunyuan_video_t2v_720p_bf16.safetensors</code> ក្នុង <code>ComfyUI/models/diffusion_models</code>
                </div>
              </div>
              <div className="p-3 rounded-lg bg-[#081024] border border-purple-400/20 space-y-1">
                <div className="font-bold text-purple-300">២. Khmer Lip-Sync Nodes</div>
                <div className="text-slate-300">
                  ដំឡើង Custom Nodes ក្នុង ComfyUI Manager:
                </div>
                <div className="text-slate-400 font-mono">
                  ComfyUI-LivePortraitKJ, ComfyUI-SadTalker, ComfyUI_Wav2Lip, ComfyUI-VideoHelperSuite
                </div>
              </div>
              <div className="p-3 rounded-lg bg-[#081024] border border-emerald-400/20 space-y-1">
                <div className="font-bold text-emerald-300">៣. F5-TTS / XTTS-v2 &amp; Foley</div>
                <div className="text-slate-300 font-mono">
                  F5-TTS (:7860) / XTTS-v2 (:8020)
                </div>
                <div className="text-slate-400">
                  Audio Foley Mixer (ដង្ហើម ភ្លៀង ដាវប៉ះគ្នា ផ្គរលាន់) ដំណើរការ 100% លើ Browser ដោយមិនបាច់រង់ចាំ GPU ទេ។
                </div>
              </div>
            </div>
          </div>
        )}

        {showLocalGpuControls && showEndpointEditor && (
          <div className="mt-4 pt-4 border-t border-cyan-400/15 grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-cyan-200 mb-1">
                ComfyUI Local API (127.0.0.1 / localhost)
              </label>
              <input
                type="text"
                value={endpoints.comfyUrl}
                onChange={(e) => setEndpoints((p) => ({ ...p, comfyUrl: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl bg-[#040814] border border-cyan-400/30 text-xs font-mono text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-cyan-200 mb-1">
                F5-TTS Local API
              </label>
              <input
                type="text"
                value={endpoints.f5TtsUrl}
                onChange={(e) => setEndpoints((p) => ({ ...p, f5TtsUrl: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl bg-[#040814] border border-cyan-400/30 text-xs font-mono text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-cyan-200 mb-1">
                XTTS-v2 Local API
              </label>
              <input
                type="text"
                value={endpoints.xttsUrl}
                onChange={(e) => setEndpoints((p) => ({ ...p, xttsUrl: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl bg-[#040814] border border-cyan-400/30 text-xs font-mono text-white"
              />
            </div>
          </div>
        )}
      </section>

      {/* 4 Pillars Selector Tabs */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
        {[
          {
            id: "hybrid_film" as CinemaSection,
            num: "១",
            title: "Hybrid Film & Director Storyboard",
            sub: "Seedance 2.5 · Kling 4.0 (4K 21:9) · Hailuo 2.3",
            icon: Clapperboard
          },
          {
            id: "t2v_i2v" as CinemaSection,
            num: "២",
            title: "បង្កើតវីដេអូចលនាពិត (T2V / I2V)",
            sub: "ComfyUI + Wan 2.1 / HunyuanVideo",
            icon: Film
          },
          {
            id: "lipsync" as CinemaSection,
            num: "៣",
            title: "មាត់និយាយត្រូវសំឡេងខ្មែរ (Lip-Sync)",
            sub: "Wav2Lip / SadTalker / LivePortrait",
            icon: Smile
          },
          {
            id: "voice_foley" as CinemaSection,
            num: "៤",
            title: "សំឡេងខ្មែរ + ដង្ហើម & Foley Mixer",
            sub: "F5-TTS / XTTS-v2 + Audio Foley Mixer",
            icon: AudioLines
          }
        ].map((pillar) => {
          const Icon = pillar.icon;
          const isActive = activeSection === pillar.id;
          return (
            <button
              key={pillar.id}
              type="button"
              onClick={() => setActiveSection(pillar.id)}
              className={`text-left p-4 rounded-2xl border transition-all cursor-pointer flex items-start gap-3 ${
                isActive
                  ? "bg-gradient-to-br from-cyan-500/20 via-[#0A1630] to-purple-500/15 border-cyan-400 shadow-[0_0_24px_rgba(34,211,238,0.22)]"
                  : "bg-[#070E20] border-cyan-400/20 hover:border-cyan-400/50"
              }`}
            >
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 font-bold text-sm ${
                  isActive
                    ? "bg-gradient-to-br from-cyan-400 to-amber-400 text-slate-950"
                    : "bg-[#040814] text-cyan-300 border border-cyan-400/30"
                }`}
              >
                <Icon className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-mono font-bold text-amber-300">PILLAR {pillar.num}</div>
                <div className="text-sm font-extrabold text-white truncate">{pillar.title}</div>
                <div className="text-[11px] text-slate-300 mt-0.5 truncate">{pillar.sub}</div>
              </div>
            </button>
          );
        })}
      </div>

      {/* =================================================================== */}
      {/* SECTION 0: Hybrid AI Film Studio (iQIYI) & Director Storyboard      */}
      {/* =================================================================== */}
      {activeSection === "hybrid_film" && (
        <HybridFilmDirectorPanel
          brandConfig={brandConfig}
          activeAiEngine={activeAiEngine}
          onChangeAiEngine={handleEngineChange}
          onSendVideoToTimeline={onSendVideoToTimeline}
          onSendStoryboardScenes={onSendStoryboardScenes}
        />
      )}

      {/* =================================================================== */}
      {/* SECTION 1: Text/Image-to-Video (ComfyUI + Wan 2.1 / HunyuanVideo)   */}
      {/* =================================================================== */}
      {activeSection === "t2v_i2v" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-[#070E20] rounded-2xl border border-cyan-400/25 p-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-extrabold text-white flex items-center gap-2">
                <Cpu className="w-4 h-4 text-cyan-300" />
                <span>កំណត់រចនាសម្ព័ន្ធ Wan 2.1 / HunyuanVideo</span>
              </h2>
              <button
                type="button"
                onClick={handleDownloadVideoWorkflowJson}
                className="px-3 py-1.5 rounded-xl bg-[#040814] hover:bg-[#0D1935] border border-cyan-400/35 text-xs font-bold text-cyan-200 flex items-center gap-1.5 cursor-pointer"
              >
                <FileJson className="w-3.5 h-3.5 text-amber-300" />
                <span>ទាញយក ComfyUI JSON</span>
              </button>
            </div>

            {/* Model Selection */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {[
                { id: "wan21_i2v" as LocalAiVideoModel, label: "Wan 2.1 I2V (14B)", desc: "រូបតួអង្គ -> វីដេអូ" },
                { id: "wan21_t2v" as LocalAiVideoModel, label: "Wan 2.1 T2V (14B)", desc: "អក្សរ -> វីដេអូ" },
                { id: "hunyuan_video" as LocalAiVideoModel, label: "HunyuanVideo", desc: "720p កុនពិតៗ" }
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setVideoModel(m.id)}
                  className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                    videoModel === m.id
                      ? "bg-cyan-500/20 border-cyan-400 text-white"
                      : "bg-[#040814] border-slate-800 text-slate-300 hover:border-cyan-400/40"
                  }`}
                >
                  <div className="text-xs font-extrabold">{m.label}</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">{m.desc}</div>
                </button>
              ))}
            </div>

            {/* Smart Cloud AI Cinema Director Selector (Seedance 2.5 / Kling 4.0 / Hailuo 2.3 / Kling v3 / MiniMax H3 Max / Auto) */}
            <div className="flex flex-wrap items-center justify-between gap-2 bg-[#040814] rounded-xl border border-cyan-400/20 px-3.5 py-2.5">
              <div className="text-[11px] font-semibold text-cyan-200">
                ម៉ាស៊ីនដឹកនាំភាពយន្ត I2V / Smart AI:
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: "auto", label: "Auto AI" },
                    { id: "seedance-2.5", label: "Seedance 2.5" },
                    { id: "kling-4.0", label: "Kling 4.0" },
                    { id: "hailuo-2.3", label: "Hailuo 2.3" },
                    { id: "kling-v3-standard-image-to-video", label: "Kling v3 I2V" },
                    { id: "minimax-h3-max-image-to-video", label: "MiniMax H3 Max" }
                  ] as Array<{ id: AiEngineId; label: string }>
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleEngineChange(item.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                      activeAiEngine === item.id
                        ? "bg-amber-400 text-slate-950 border-amber-300"
                        : "bg-[#081228] text-slate-300 border-cyan-400/25 hover:text-white"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Character Image Input (used especially for Wan 2.1 I2V) */}
            <div className="bg-[#040814] rounded-xl border border-cyan-400/20 p-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-bold text-white">រូបភាពតួអង្គ (Character Frame)</div>
                  <div className="text-[11px] text-slate-400">
                    សម្រាប់ Wan 2.1 Image-to-Video ដើម្បីឱ្យតួអង្គកម្រើក ដើរ ហោះ ឬវាយគ្នា
                  </div>
                </div>
                <label className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-cyan-500/25 to-purple-500/25 hover:from-cyan-500/35 hover:to-purple-500/35 border border-cyan-400/50 text-xs font-bold text-white flex items-center gap-2 cursor-pointer shrink-0">
                  <Upload className="w-3.5 h-3.5 text-amber-300" />
                  <span>{characterImageUrl ? "ប្តូររូបតួអង្គ" : "ជ្រើសរើសរូបតួអង្គ"}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleUploadCharacterImage}
                    className="hidden"
                  />
                </label>
              </div>
              {characterImageUrl && (
                <div className="mt-3 flex items-center gap-3">
                  <img
                    src={characterImageUrl}
                    alt="Character preview"
                    className="w-20 h-20 rounded-xl object-cover border border-cyan-400/50"
                  />
                  <div className="text-xs text-slate-300">
                    <div className="font-bold text-cyan-200">{characterImageFile?.name || "character.png"}</div>
                    <button
                      type="button"
                      onClick={() => {
                        setCharacterImageUrl(null);
                        setCharacterImageFile(null);
                      }}
                      className="mt-1 text-[11px] text-rose-300 hover:text-rose-200 underline cursor-pointer"
                    >
                      ដករូបចេញ
                    </button>
                  </div>
                </div>
              )}

              {/* 1-Click Photorealistic Cinema Cast Presets */}
              <div className="mt-3 pt-3 border-t border-cyan-400/15 space-y-1.5">
                <div className="text-[11px] font-bold text-cyan-200">
                  ឬជ្រើសរើសតួអង្គមនុស្សពិត 1-Click (Photorealistic Cast):
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {ACTOR_GALLERY_CHOICES.slice(0, 5).map((actor) => (
                    <button
                      key={actor.id}
                      type="button"
                      onClick={() => void handleSelectPresetCharacter(actor)}
                      className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-[#081228] hover:bg-cyan-500/20 border border-cyan-400/30 text-[11px] text-slate-200 cursor-pointer"
                    >
                      <img
                        src={actor.url}
                        alt={actor.label}
                        className="w-5 h-5 rounded object-cover"
                      />
                      <span>{actor.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Motion Presets */}
            <div>
              <label className="block text-xs font-bold text-cyan-200 mb-2">
                ចលនាតួអង្គភាពយន្ត (Action Motion)
              </label>
              <div className="flex flex-wrap gap-2">
                {MOTION_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setMotionPresetId(p.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                      motionPresetId === p.id
                        ? "bg-amber-400 text-slate-950 border-amber-300"
                        : "bg-[#040814] text-slate-300 border-slate-800 hover:border-cyan-400/40"
                    }`}
                  >
                    {p.khmerLabel}
                  </button>
                ))}
              </div>
            </div>

            {/* Prompt Input */}
            <div>
              <label className="block text-xs font-bold text-cyan-200 mb-1.5">
                ពាក្យបញ្ជាសកម្មភាពឈុតកុន (Cinema Motion Prompt)
              </label>
              <textarea
                rows={3}
                value={videoPrompt}
                onChange={(e) => setVideoPrompt(e.target.value)}
                placeholder="ឧទាហរណ៍៖ តួអង្គដើរកាត់ភ្លៀងនៅមុខប្រាសាទបុរាណ រួចហក់ហោះវាយគ្នា..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#040814] border border-cyan-400/30 focus:border-cyan-400 text-sm text-white outline-none"
              />
            </div>

            {/* Resolution & Steps */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">
                  ទំហំវីដេអូ (Resolution)
                </label>
                <select
                  value={videoResolution}
                  onChange={(e) =>
                    setVideoResolution(e.target.value as "832x480" | "480x832" | "1280x720")
                  }
                  className="w-full px-3 py-2 rounded-xl bg-[#040814] border border-cyan-400/30 text-xs font-mono text-white"
                >
                  <option value="832x480">832×480 (16:9 Wan 2.1 Fast)</option>
                  <option value="480x832">480×832 (9:16 TikTok / Reels)</option>
                  <option value="1280x720">1280×720 (HD Cinema)</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">
                  Sampling Steps (<span className="font-mono tabular-nums">{videoSteps}</span>)
                </label>
                <input
                  type="range"
                  min={12}
                  max={40}
                  value={videoSteps}
                  onChange={(e) => setVideoSteps(Number(e.target.value))}
                  className="w-full accent-cyan-400 mt-2"
                />
              </div>
            </div>

            {motionError && (
              <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-400/40 text-xs text-rose-200">
                {motionError}
              </div>
            )}

            <button
              type="button"
              onClick={handleGenerateRealMotion}
              disabled={isGeneratingMotion}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-cyan-400 via-sky-400 to-amber-400 text-slate-950 font-extrabold text-sm flex items-center justify-center gap-2 shadow-[0_0_24px_rgba(34,211,238,0.3)] hover:brightness-110 transition-all cursor-pointer disabled:opacity-60"
            >
              {isGeneratingMotion ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span className="font-mono tabular-nums">
                    {motionProgressPct}% — {motionProgressMsg}
                  </span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>
                    {status.comfyOnline
                      ? "បង្កើតវីដេអូពិតតាម ComfyUI GPU"
                      : "បង្កើត Cinema Video (Preview / ComfyUI)"}
                  </span>
                </>
              )}
            </button>
          </div>

          {/* Right Preview Column */}
          <div className="lg:col-span-5 bg-[#070E20] rounded-2xl border border-cyan-400/25 p-5 flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-extrabold text-cyan-200 uppercase tracking-wider">
                  លទ្ធផលវីដេអូចលនាពិត (Output Monitor)
                </h3>
                {motionResult && (
                  <span className="px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/40 text-[10px] font-mono text-emerald-200">
                    {motionResult.source === "comfyui" ? "ComfyUI GPU" : "Studio Preview"}
                  </span>
                )}
              </div>

              <div className="studio-media-stage aspect-video rounded-xl bg-[#030610] border border-slate-800 overflow-hidden flex items-center justify-center">
                {motionResult ? (
                  <video
                    src={motionResult.url}
                    controls
                    autoPlay
                    loop
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <div className="text-center p-6 space-y-2">
                    <Film className="w-10 h-10 text-cyan-400/40 mx-auto" />
                    <p className="text-xs text-slate-400">
                      វីដេអូ Wan 2.1 / HunyuanVideo នឹងបង្ហាញនៅទីនេះ
                    </p>
                  </div>
                )}
              </div>
            </div>

            {motionResult && (
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() =>
                    onSendVideoToTimeline(
                      motionResult.url,
                      motionResult.durationSec,
                      motionResult.title
                    )
                  }
                  className="py-2.5 px-3 rounded-xl bg-gradient-to-r from-purple-500 to-cyan-500 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>បញ្ជូនទៅកាត់ត Pro</span>
                </button>
                <a
                  href={motionResult.url}
                  download={`${motionResult.title}.mp4`}
                  className="py-2.5 px-3 rounded-xl bg-[#0B152C] hover:bg-[#13244A] border border-cyan-400/35 text-cyan-200 text-xs font-bold flex items-center justify-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>ទាញយកវីដេអូ</span>
                </a>
              </div>
            )}
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* SECTION 2: Khmer Lip-Sync (Wav2Lip / SadTalker / LivePortrait)      */}
      {/* =================================================================== */}
      {activeSection === "lipsync" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-[#070E20] rounded-2xl border border-cyan-400/25 p-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-extrabold text-white flex items-center gap-2">
                <Smile className="w-4 h-4 text-amber-300" />
                <span>មាត់និយាយត្រូវតាមសំឡេងខ្មែរ &amp; ទឹកមុខតួអង្គ</span>
              </h2>
              <button
                type="button"
                onClick={handleDownloadLipSyncWorkflowJson}
                className="px-3 py-1.5 rounded-xl bg-[#040814] hover:bg-[#0D1935] border border-cyan-400/35 text-xs font-bold text-cyan-200 flex items-center gap-1.5 cursor-pointer"
              >
                <FileJson className="w-3.5 h-3.5 text-amber-300" />
                <span>ទាញយក Lip-Sync JSON</span>
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              {[
                { id: "liveportrait" as LipSyncEngineId, label: "LivePortrait", desc: "ទឹកមុខធម្មជាតិ 4K" },
                { id: "sadtalker" as LipSyncEngineId, label: "SadTalker", desc: "ងាកក្បាល + មាត់" },
                { id: "wav2lip" as LipSyncEngineId, label: "Wav2Lip", desc: "មាត់ត្រូវខ្មែរ 100%" }
              ].map((eng) => (
                <button
                  key={eng.id}
                  type="button"
                  onClick={() => setLipEngine(eng.id)}
                  className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                    lipEngine === eng.id
                      ? "bg-purple-500/20 border-purple-400 text-white"
                      : "bg-[#040814] border-slate-800 text-slate-300 hover:border-cyan-400/40"
                  }`}
                >
                  <div className="text-xs font-extrabold">{eng.label}</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">{eng.desc}</div>
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Portrait Upload */}
              <div className="bg-[#040814] rounded-xl border border-cyan-400/20 p-3.5 space-y-2.5">
                <div className="text-xs font-bold text-white">១. រូបផ្ទៃមុខតួអង្គ</div>
                <label className="w-full py-2.5 px-3 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/40 text-xs font-bold text-cyan-100 flex items-center justify-center gap-2 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{lipFaceFile ? lipFaceFile.name.slice(0, 18) : "ជ្រើសរើសរូបតួអង្គ"}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleUploadLipFace}
                    className="hidden"
                  />
                </label>
                {lipFaceImageUrl && (
                  <img
                    src={lipFaceImageUrl}
                    alt="LipSync portrait"
                    className="w-full h-28 object-cover rounded-lg border border-cyan-400/40"
                  />
                )}
                <div className="flex flex-wrap gap-1 pt-1">
                  {ACTOR_GALLERY_CHOICES.slice(0, 4).map((actor) => (
                    <button
                      key={actor.id}
                      type="button"
                      onClick={() => void handleSelectPresetLipFace(actor)}
                      className="flex items-center gap-1 px-1.5 py-1 rounded-md bg-[#081228] hover:bg-purple-500/25 border border-purple-400/30 text-[10px] text-slate-200 cursor-pointer"
                      title={actor.label}
                    >
                      <img
                        src={actor.url}
                        alt={actor.label}
                        className="w-4 h-4 rounded object-cover"
                      />
                      <span className="truncate max-w-[78px]">{actor.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Audio Input */}
              <div className="bg-[#040814] rounded-xl border border-cyan-400/20 p-3.5 space-y-2.5">
                <div className="text-xs font-bold text-white">២. សំឡេងខ្មែរ (Audio Drive)</div>
                <label className="w-full py-2.5 px-3 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/40 text-xs font-bold text-amber-100 flex items-center justify-center gap-2 cursor-pointer">
                  <Mic className="w-3.5 h-3.5" />
                  <span>
                    {lipCustomAudioFile
                      ? lipCustomAudioFile.name.slice(0, 18)
                      : mixedCinemaAudio
                        ? "ប្រើសំឡេង Mix Foley ពី Pillar ៣"
                        : "Upload .WAV / .MP3 (ឬប្រើអក្សរ)"}
                  </span>
                  <input
                    type="file"
                    accept="audio/*"
                    onChange={(e) => setLipCustomAudioFile(e.target.files?.[0] || null)}
                    className="hidden"
                  />
                </label>
                <div className="text-[11px] text-slate-400">
                  បើមិន Upload សំឡេងទេ ប្រព័ន្ធនឹងសំយោគអក្សរខ្មែរខាងក្រោមដោយស្វ័យប្រវត្តិ។
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">តួអង្គសំឡេង</label>
                <select
                  value={lipCharacterId}
                  onChange={(e) => setLipCharacterId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#040814] border border-cyan-400/30 text-xs text-white"
                >
                  {CHARACTERS.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.khmerName} ({c.role})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">អារម្មណ៍ទឹកមុខ</label>
                <select
                  value={lipEmotion}
                  onChange={(e) => setLipEmotion(e.target.value as CinemaEmotionMode)}
                  className="w-full px-3 py-2 rounded-xl bg-[#040814] border border-cyan-400/30 text-xs text-white"
                >
                  <option value="normal">ធម្មជាតិ (Natural)</option>
                  <option value="excited">រំភើប (Excited)</option>
                  <option value="crying">កម្សត់ យំ (Crying)</option>
                  <option value="heroic">ក្លាហាន ម៉ឺងម៉ាត់ (Heroic)</option>
                  <option value="whisper">ខ្សឹបអាថ៌កំបាំង (Whisper)</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">
                  កម្រិតទឹកមុខ (<span className="font-mono tabular-nums">{lipExpressionScale.toFixed(1)}x</span>)
                </label>
                <input
                  type="range"
                  min={0.5}
                  max={1.6}
                  step={0.1}
                  value={lipExpressionScale}
                  onChange={(e) => setLipExpressionScale(Number(e.target.value))}
                  className="w-full accent-purple-400 mt-2"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-cyan-200 mb-1.5">
                ពាក្យនិយាយខ្មែរសម្រាប់តួអង្គ
              </label>
              <textarea
                rows={2}
                value={lipDialogueText}
                onChange={(e) => setLipDialogueText(e.target.value)}
                placeholder="វាយពាក្យនិយាយខ្មែរ ឬអង់គ្លេសសម្រាប់មាត់តួអង្គ..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#040814] border border-cyan-400/30 text-sm text-white outline-none placeholder-slate-500"
              />
            </div>

            {lipError && (
              <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-400/40 text-xs text-rose-200">
                {lipError}
              </div>
            )}

            <button
              type="button"
              onClick={handleRunLipSync}
              disabled={isGeneratingLipSync}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-purple-500 via-pink-500 to-amber-400 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-[0_0_24px_rgba(168,85,247,0.3)] hover:brightness-110 cursor-pointer disabled:opacity-60"
            >
              {isGeneratingLipSync ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span className="font-mono tabular-nums">
                    {lipProgressPct}% — {lipProgressMsg}
                  </span>
                </>
              ) : (
                <>
                  <Smile className="w-4 h-4" />
                  <span>បង្កើត Lip-Sync មាត់និយាយត្រូវសំឡេងខ្មែរ</span>
                </>
              )}
            </button>
          </div>

          <div className="lg:col-span-5 bg-[#070E20] rounded-2xl border border-cyan-400/25 p-5 flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-extrabold text-purple-200 uppercase tracking-wider">
                  វីដេអូ Lip-Sync រួចរាល់
                </h3>
                {lipResult && (
                  <span className="px-2 py-0.5 rounded bg-purple-500/20 border border-purple-400/40 text-[10px] font-mono text-purple-200">
                    {lipResult.source === "comfyui" ? "ComfyUI LipSync" : "Synced Preview"}
                  </span>
                )}
              </div>

              <div className="aspect-square max-h-[380px] mx-auto w-full rounded-xl bg-[#030610] border border-slate-800 overflow-hidden flex items-center justify-center">
                {lipResult ? (
                  <video
                    src={lipResult.url}
                    controls
                    autoPlay
                    loop
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <div className="text-center p-6 space-y-2">
                    <Smile className="w-10 h-10 text-purple-400/40 mx-auto" />
                    <p className="text-xs text-slate-400">
                      វីដេអូតួអង្គនិយាយភាសាខ្មែរនឹងបង្ហាញនៅទីនេះ
                    </p>
                  </div>
                )}
              </div>
            </div>

            {lipResult && (
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() =>
                    onSendVideoToTimeline(lipResult.url, lipResult.durationSec, lipResult.title)
                  }
                  className="py-2.5 px-3 rounded-xl bg-gradient-to-r from-purple-500 to-cyan-500 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>បញ្ជូនទៅកាត់ត Pro</span>
                </button>
                <a
                  href={lipResult.url}
                  download={`${lipResult.title}.webm`}
                  className="py-2.5 px-3 rounded-xl bg-[#0B152C] hover:bg-[#13244A] border border-cyan-400/35 text-cyan-200 text-xs font-bold flex items-center justify-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>ទាញយកវីដេអូ</span>
                </a>
              </div>
            )}
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* SECTION 3: Natural Khmer Voice (F5-TTS/XTTS-v2) + Foley Mixer       */}
      {/* =================================================================== */}
      {activeSection === "voice_foley" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Emotional Khmer Voice Engine */}
          <div className="lg:col-span-5 bg-[#070E20] rounded-2xl border border-cyan-400/25 p-5 space-y-4">
            <h2 className="text-sm font-extrabold text-white flex items-center gap-2">
              <Volume2 className="w-4 h-4 text-cyan-300" />
              <span>១. សំឡេងខ្មែរធម្មជាតិ &amp; អារម្មណ៍ (F5-TTS / XTTS-v2)</span>
            </h2>

            <div className="grid grid-cols-3 gap-2">
              {[
                { id: "f5_tts" as LocalTtsEngineId, label: "F5-TTS Local" },
                { id: "xtts_v2" as LocalTtsEngineId, label: "XTTS-v2 Local" },
                { id: "khmer_neural_fallback" as LocalTtsEngineId, label: "Neural Studio" }
              ].map((e) => (
                <button
                  key={e.id}
                  type="button"
                  onClick={() => setTtsEngine(e.id)}
                  className={`py-2 px-2 rounded-xl border text-[11px] font-bold cursor-pointer ${
                    ttsEngine === e.id
                      ? "bg-cyan-500/20 border-cyan-400 text-white"
                      : "bg-[#040814] border-slate-800 text-slate-300"
                  }`}
                >
                  {e.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">តួអង្គនិយាយ</label>
                <select
                  value={ttsCharacterId}
                  onChange={(e) => setTtsCharacterId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#040814] border border-cyan-400/30 text-xs text-white"
                >
                  {CHARACTERS.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.khmerName} ({c.gender === "Female" ? "ស្រី" : "ប្រុស"})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">អារម្មណ៍សំឡេង</label>
                <select
                  value={ttsEmotion}
                  onChange={(e) => setTtsEmotion(e.target.value as CinemaEmotionMode)}
                  className="w-full px-3 py-2 rounded-xl bg-[#040814] border border-cyan-400/30 text-xs text-white"
                >
                  <option value="normal">ធម្មជាតិ (Normal)</option>
                  <option value="excited">រំភើប (Excited)</option>
                  <option value="crying">យំ អួលដើមក (Crying)</option>
                  <option value="heroic">ក្លាហាន (Heroic)</option>
                  <option value="whisper">ខ្សឹប (Whisper)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-cyan-200 mb-1.5">
                អត្ថបទនិយាយភាសាខ្មែរ
              </label>
              <textarea
                rows={3}
                value={ttsScript}
                onChange={(e) => setTtsScript(e.target.value)}
                placeholder="សរសេរអត្ថបទខ្មែរសម្រាប់តួអង្គបញ្ចេញសំឡេង..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#040814] border border-cyan-400/30 text-sm text-white outline-none placeholder-slate-500"
              />
            </div>

            <div className="bg-[#040814] rounded-xl border border-cyan-400/20 p-3 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[11px] font-bold text-white">
                  សំឡេងគំរូ Clone Voice (F5-TTS / XTTS-v2)
                </div>
                <div className="text-[10px] text-slate-400 truncate">
                  {refVoiceName || "Upload សំឡេងតួអង្គដើម 3-10 វិនាទី (.WAV/.MP3)"}
                </div>
              </div>
              <label className="px-3 py-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/40 text-[11px] font-bold text-cyan-200 cursor-pointer shrink-0">
                <span>{refVoiceName ? "ប្តូរសំឡេង" : "Upload គំរូ"}</span>
                <input
                  type="file"
                  accept="audio/*"
                  onChange={handleUploadRefVoice}
                  className="hidden"
                />
              </label>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-300 mb-1">
                កម្រិតសំឡេងនិយាយ Voice Gain (
                <span className="font-mono tabular-nums">{Math.round(voiceGain * 100)}%</span>)
              </label>
              <input
                type="range"
                min={0}
                max={1.5}
                step={0.05}
                value={voiceGain}
                onChange={(e) => setVoiceGain(Number(e.target.value))}
                className="w-full accent-cyan-400"
              />
            </div>

            <button
              type="button"
              onClick={handleGenerateKhmerVoice}
              disabled={isGeneratingVoice || !ttsScript.trim()}
              className="w-full py-2.5 rounded-xl bg-[#0B1836] hover:bg-[#122654] border border-cyan-400/50 text-xs font-extrabold text-cyan-100 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {isGeneratingVoice ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Mic className="w-4 h-4 text-amber-300" />
              )}
              <span>សំយោគសំឡេងនិយាយជាមុន</span>
            </button>

            {synthesizedVoice && (
              <div className="p-3 rounded-xl bg-[#040814] border border-emerald-400/30 space-y-2">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-bold text-emerald-300">សំឡេងដើមរួចរាល់</span>
                  <span className="text-slate-400">{synthesizedVoice.engineLabel}</span>
                </div>
                <audio src={synthesizedVoice.audioUrl} controls className="w-full h-9" />
              </div>
            )}
          </div>

          {/* Right: Real Multi-Track Audio & Microphone Mixer */}
          <div className="lg:col-span-7 bg-[#070E20] rounded-2xl border border-cyan-400/25 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-extrabold text-white flex items-center gap-2">
                <Waves className="w-4 h-4 text-amber-300" />
                <span>២. Multi-Track Audio &amp; Mic Mixer (សំឡេង &amp; ភ្លេងពិត)</span>
              </h2>
              <div className="flex flex-wrap gap-2">
                <label className="px-3 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/45 text-xs font-bold text-cyan-100 flex items-center gap-1.5 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload ភ្លេង/សំឡេង (.MP3/.WAV)</span>
                  <input
                    type="file"
                    accept="audio/*"
                    multiple
                    onChange={handleUploadRealAudioTracks}
                    className="hidden"
                  />
                </label>

                {isRecordingTrack ? (
                  <button
                    type="button"
                    onClick={handleStopTrackMicRecording}
                    className="px-3 py-1.5 rounded-lg bg-rose-500 hover:bg-rose-400 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Square className="w-3.5 h-3.5 fill-current" />
                    <span className="font-mono tabular-nums">ឈប់ថត ({trackRecSeconds}s)</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void handleStartTrackMicRecording()}
                    className="px-3 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/45 text-xs font-bold text-rose-200 flex items-center gap-1.5 cursor-pointer"
                  >
                    <Mic className="w-3.5 h-3.5" />
                    <span>ថតសំឡេងពី Mic</span>
                  </button>
                )}
              </div>
            </div>

            {realAudioTracks.length === 0 ? (
              <div className="p-8 rounded-xl bg-[#040814] border border-dashed border-cyan-400/30 text-center space-y-2">
                <Waves className="w-7 h-7 text-cyan-400/60 mx-auto" />
                <div className="text-xs font-bold text-slate-200">
                  មិនទាន់មានឯកសារភ្លេង ឬសំឡេងបរិយាកាសទេ
                </div>
                <p className="text-[11px] text-slate-400 max-w-md mx-auto">
                  សូម Upload ឯកសារភ្លេង MP3/WAV ផ្ទាល់ខ្លួន ឬថតសំឡេងផ្ទាល់ពីមីក្រូហ្វូន ដើម្បីលាយជាមួយសំឡេងតួអង្គ។
                </p>
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1">
                {realAudioTracks.map((layer) => (
                  <div
                    key={layer.id}
                    className={`p-3 rounded-xl border transition-all ${
                      layer.enabled
                        ? "bg-[#0A1733] border-cyan-400/60"
                        : "bg-[#040814] border-slate-800/90 opacity-70"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <label className="flex items-center gap-2 cursor-pointer min-w-0 flex-1">
                        <input
                          type="checkbox"
                          checked={layer.enabled}
                          onChange={(e) =>
                            setRealAudioTracks((prev) =>
                              prev.map((x) =>
                                x.id === layer.id ? { ...x, enabled: e.target.checked } : x
                              )
                            )
                          }
                          className="accent-cyan-400 cursor-pointer"
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white truncate">{layer.name}</div>
                          <div className="text-[10px] font-mono tabular-nums text-slate-400">
                            {layer.sourceType === "mic" ? "MIC" : "FILE"} · {layer.durationSec.toFixed(1)}s
                          </div>
                        </div>
                      </label>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            setRealAudioTracks((prev) =>
                              prev.map((x) => (x.id === layer.id ? { ...x, loop: !x.loop } : x))
                            )
                          }
                          className={`px-2 py-1 rounded text-[10px] font-bold border cursor-pointer ${
                            layer.loop
                              ? "bg-indigo-500/25 border-indigo-400/50 text-indigo-200"
                              : "bg-slate-800 border-slate-700 text-slate-400"
                          }`}
                        >
                          Loop
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleTogglePlayTrack(layer)}
                          className="p-1.5 rounded-lg bg-[#081228] hover:bg-cyan-500/20 border border-cyan-400/30 text-cyan-200 cursor-pointer"
                        >
                          {playingTrackId === layer.id ? (
                            <Pause className="w-3 h-3" />
                          ) : (
                            <Play className="w-3 h-3" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setRealAudioTracks((prev) => prev.filter((x) => x.id !== layer.id))
                          }
                          className="p-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/30 border border-rose-400/30 text-rose-300 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>

                    <div className="mt-2.5 flex items-center gap-3">
                      <span className="text-[10px] font-mono tabular-nums text-slate-300 w-10">
                        {Math.round(layer.volume * 100)}%
                      </span>
                      <input
                        type="range"
                        min={0}
                        max={1.4}
                        step={0.05}
                        value={layer.volume}
                        onChange={(e) =>
                          setRealAudioTracks((prev) =>
                            prev.map((x) =>
                              x.id === layer.id
                                ? { ...x, volume: Number(e.target.value), enabled: true }
                                : x
                            )
                          )
                        }
                        className="flex-1 accent-cyan-400"
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}

            {voiceError && (
              <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-400/40 text-xs text-rose-200">
                {voiceError}
              </div>
            )}

            <button
              type="button"
              onClick={handleMixCinemaAudio}
              disabled={isMixingFoley}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-cyan-400 via-emerald-400 to-amber-400 text-slate-950 font-extrabold text-sm flex items-center justify-center gap-2 shadow-[0_0_24px_rgba(16,185,129,0.28)] hover:brightness-110 cursor-pointer disabled:opacity-60"
            >
              {isMixingFoley ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>កំពុង Mix សំឡេងខ្មែរ + Audio Tracks WAV...</span>
                </>
              ) : (
                <>
                  <Sliders className="w-4 h-4" />
                  <span>Mix សំឡេងនិយាយ + ភ្លេងផ្ទាល់ខ្លួន (Master WAV)</span>
                </>
              )}
            </button>

            {mixedCinemaAudio && (
              <div className="p-4 rounded-xl bg-[#040814] border border-cyan-400/40 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-extrabold text-cyan-200">
                    Master Cinema Track: {mixedCinemaAudio.title}
                  </span>
                  <span className="font-mono tabular-nums text-amber-300">
                    {formatDisplayTime(mixedCinemaAudio.durationSec)}
                  </span>
                </div>
                <audio src={mixedCinemaAudio.audioUrl} controls className="w-full h-10" />
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveSection("lipsync")}
                    className="py-2 px-3 rounded-xl bg-gradient-to-r from-amber-400 to-orange-400 text-slate-950 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Smile className="w-3.5 h-3.5" />
                    <span>ភ្ជាប់ទៅ Lip-Sync</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onSendAudioToTimeline(
                        mixedCinemaAudio.audioUrl,
                        mixedCinemaAudio.durationSec,
                        mixedCinemaAudio.title,
                        "audio"
                      )
                    }
                    className="py-2 px-3 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-500 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>ដាក់ Voice Track</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onSendAudioToTimeline(
                        mixedCinemaAudio.audioUrl,
                        mixedCinemaAudio.durationSec,
                        mixedCinemaAudio.title,
                        "music"
                      )
                    }
                    className="py-2 px-3 rounded-xl bg-gradient-to-r from-purple-500 to-pink-500 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>ដាក់ Music/SFX</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadFile(
                        mixedCinemaAudio.audioBlob,
                        `${mixedCinemaAudio.title}.wav`,
                        "audio/wav"
                      )
                    }
                    className="py-2 px-3 rounded-xl bg-[#0B152C] hover:bg-[#13244A] border border-cyan-400/35 text-cyan-200 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>ទាញយក .WAV</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
