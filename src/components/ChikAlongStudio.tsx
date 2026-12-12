import React, { useState, useRef, useEffect, useCallback } from "react";
import {
  Scene,
  StoryProject,
  StudioTab,
  BrandConfig,
  TimelineClip,
  CinemaFilterId,
  CinemaFormat,
  MediaAsset,
  TextMotionPreset,
  TextFontFamily,
  TextBgBoxStyle,
  StickerMotionPreset,
  TrackId,
  TrackMetaState,
  VisualizerPresetId,
  AmbientLoopMode,
  AiEngineId,
  StudioThemeId
} from "../types";
import { AiEngineSelector } from "./AiEngineSelector";
import { getStoredAiEngine, setStoredAiEngine } from "../utils/aiRegistry";
import { STUDIO_THEMES, applyStudioTheme, getStoredStudioTheme } from "../utils/theme";
import { ToolbarRingTrigger, useToolbarAutoHide } from "./ToolbarAutoHideRing";
import { useOwnerMode } from "../utils/ownerContext";
import {
  CINEMA_FILTERS,
  RESOLUTION_PRESETS,
  renderMasterCanvasFrame,
  downloadTrue8KPNG,
  getCachedImage,
  TextOverlayLayer,
  VISUALIZER_PRESETS,
  VisualizerOverlayLayer
} from "../utils/cinema8k";
import { CHARACTERS, getCharacter } from "../data/characters";
import {
  REAL_STICKERS,
  STUDIO_IMAGES,
  getCharacterPortraitUrl
} from "../data/studioAssets";
import { synthesizeSceneAudio, STUDIO_PRESETS, downloadFile } from "../utils/audio";
import { buildInitialTimelineFromProject } from "../utils/timelineHelpers";
import { extractAudioFromVideoUrlToWav } from "../utils/ambientAudioEngine";
import type { DownloadedMediaItem } from "./DownloaderWorkspace";
import {
  Film,
  Type,
  Sparkles,
  Wand2,
  ArrowRightLeft,
  Volume2,
  Gauge,
  Crop,
  Sliders,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  RotateCcw,
  RotateCw,
  FolderOpen,
  Save,
  Download,
  Maximize,
  Scissors,
  Copy,
  Trash2,
  Star,
  ShieldCheck,
  Plus,
  X,
  Check,
  RefreshCw,
  Video,
  Grid,
  Magnet,
  BookOpen,
  Eye,
  EyeOff,
  VolumeX,
  Lock,
  Unlock,
  Move,
  Music,
  Repeat,
  Mic,
  Square,
  Disc,
  Palette,
  Zap,
  Globe,
  FileText,
  Clapperboard,
  Bot,
  Pin
} from "lucide-react";

interface ChikAlongStudioProps {
  project: StoryProject;
  brandConfig: BrandConfig;
  timelineClips: TimelineClip[];
  onChangeTimelineClips: React.Dispatch<React.SetStateAction<TimelineClip[]>>;
  mediaAssets: MediaAsset[];
  onChangeMediaAssets: React.Dispatch<React.SetStateAction<MediaAsset[]>>;
  trackStates: Record<TrackId, TrackMetaState>;
  onChangeTrackStates: React.Dispatch<React.SetStateAction<Record<TrackId, TrackMetaState>>>;
  selectedClipId: string | null;
  onChangeSelectedClipId: React.Dispatch<React.SetStateAction<string | null>>;
  onUpdateProject: (project: StoryProject) => void;
  onUpdateBrand: (config: BrandConfig) => void;
  onOpenBrandManager: () => void;
  onOpenBatchImporter: () => void;
  onOpenPromptVideo?: () => void;
  injectedPromptVideo?: {
    id: string;
    url: string;
    duration: number;
    title: string;
    mediaType?: "video" | "image";
  } | null;
  onConsumeInjectedPromptVideo?: () => void;
  injectedAudioClip?: {
    id: string;
    url: string;
    duration: number;
    title: string;
    targetTrack?: "audio" | "music";
  } | null;
  onConsumeInjectedAudioClip?: () => void;
  onSwitchToStoryline?: () => void;
  onSwitchTab?: (tab: StudioTab) => void;
  downloadedItems?: DownloadedMediaItem[];
  selectedAiEngine?: AiEngineId;
  onChangeAiEngine?: (engine: AiEngineId) => void;
  onOpenAgentsChat?: () => void;
  studioTheme?: StudioThemeId;
  onChangeStudioTheme?: (theme: StudioThemeId) => void;
}

type RailTab =
  | "media"
  | "audio"
  | "text"
  | "sticker"
  | "effect"
  | "visualizer"
  | "trans"
  | "captions"
  | "tts"
  | "separate"
  | "filter"
  | "live_voice"
  | "download"
  | "speed"
  | "crop"
  | "adjust";
type MediaFilterType = "video" | "audio" | "image";

const TRACK_CONFIG: { id: TrackId; name: string; colorClass: string }[] = [
  { id: "video", name: "វីដេអូ", colorClass: "bg-cyan-700/85" },
  { id: "visualizer", name: "Visualizer", colorClass: "bg-fuchsia-700/85" },
  { id: "audio", name: "សំឡេង", colorClass: "bg-emerald-700/85" },
  { id: "music", name: "ភ្លេង Ambient", colorClass: "bg-indigo-700/85" },
  { id: "text", name: "អក្សរ", colorClass: "bg-violet-700/85" },
  { id: "sticker", name: "រូបភាព", colorClass: "bg-amber-600/85" },
  { id: "effect", name: "Flux FX", colorClass: "bg-sky-700/85" }
];

const EFFECT_PRESETS = [
  { id: "none", name: "Clear Master", khmer: "ធម្មតាច្បាស់ល្អ", desc: "គ្មាន Effect បន្ថែម" },
  { id: "quantum_grid", name: "Quantum Alen Grid", khmer: "បន្ទាត់កង់ទិច Alen", desc: "បន្ទាត់វិទ្យាសាស្ត្រអនាគត" },
  { id: "hologram_scan", name: "Hologram Scanline", khmer: "រលកពន្លឺ Hologram", desc: "ពន្លឺហូឡូក្រាមរត់លើអេក្រង់" },
  { id: "angkor_aura", name: "Angkor Gold Aura", khmer: "រស្មីមាសអង្គរ", desc: "ពន្លឺមាសរះជុំវិញតួអង្គ" },
  { id: "club_lasers", name: "Club Laser Beams", khmer: "ពន្លឺឡាស៊ែរក្លឹប", desc: "កាំរស្មីឡាស៊ែររាំតាមភ្លេង" },
  { id: "cyber_glitch", name: "Cyber Glitch Pulse", khmer: "រំញ័រ Cyber Glitch", desc: "រលកពន្លឺ Cyber ទាន់សម័យ" },
  { id: "triangle_tunnel_red", name: "4K Triangle Neon Tunnel", khmer: "ផ្លូវត្រីកោណ Cyberpunk ក្រហម", desc: "រូងត្រីកោណ Neon វិល 3D បែប 4K" },
  { id: "trippy_checker_neon", name: "Trippy Checker Vortex", khmer: "ខ្សែបូរការ៉ូ Trippy Neon", desc: "លំនាំការ៉ូខ្មៅស & គែមពន្លឺឥន្ទធនូ" },
  { id: "anyma_sphere_dome", name: "Anyma Sphere Stage FX", khmer: "ពន្លឺ Sphere Concert & Halo", desc: "កងពន្លឺឆាក Sphere Las Vegas" },
  { id: "anamorphic_bloom_flare", name: "Anamorphic Cinema Flare", khmer: "ពន្លឺ Lens Flare ភាពយន្ត", desc: "ពន្លឺជះបែបកាមេរ៉ា Anamorphic" }
];

const TEXT_MOTION_PRESETS: {
  id: TextMotionPreset;
  label: string;
  khmer: string;
  sampleText: string;
  fontFamily: TextFontFamily;
  textColor: string;
  bgBoxStyle: TextBgBoxStyle;
}[] = [
  {
    id: "fade_pop",
    label: "Fade Pop",
    khmer: "លោតបង្ហាញរលូន",
    sampleText: "",
    fontFamily: "angkor",
    textColor: "#FDE047",
    bgBoxStyle: "neon_glass"
  },
  {
    id: "slide_up",
    label: "Slide Up",
    khmer: "រំកិលឡើងលើ",
    sampleText: "",
    fontFamily: "khmer_sans",
    textColor: "#FFFFFF",
    bgBoxStyle: "pill_dark"
  },
  {
    id: "typewriter",
    label: "Typewriter",
    khmer: "វាយអក្សរម្តងមួយតួ",
    sampleText: "",
    fontFamily: "khmer_sans",
    textColor: "#67E8F9",
    bgBoxStyle: "pill_dark"
  },
  {
    id: "neon_pulse",
    label: "Neon Pulse",
    khmer: "ភ្លើងអ៊ីយូតាលោត",
    sampleText: "",
    fontFamily: "orbitron",
    textColor: "#22D3EE",
    bgBoxStyle: "neon_glass"
  },
  {
    id: "zoom_bounce",
    label: "Zoom Bounce",
    khmer: "ពង្រីកលោតស្វាគមន៍",
    sampleText: "",
    fontFamily: "angkor",
    textColor: "#FDE047",
    bgBoxStyle: "gold_banner"
  },
  {
    id: "karaoke_glow",
    label: "Karaoke Glow",
    khmer: "រត់ពណ៌តាមចង្វាក់",
    sampleText: "",
    fontFamily: "khmer_sans",
    textColor: "#FFFFFF",
    bgBoxStyle: "none"
  }
];

export const ChikAlongStudio: React.FC<ChikAlongStudioProps> = ({
  project,
  brandConfig,
  timelineClips,
  onChangeTimelineClips: setTimelineClips,
  mediaAssets,
  onChangeMediaAssets: setMediaAssets,
  trackStates,
  onChangeTrackStates: setTrackStates,
  selectedClipId,
  onChangeSelectedClipId: setSelectedClipId,
  onUpdateProject,
  onOpenBrandManager,
  onOpenBatchImporter,
  onOpenPromptVideo,
  injectedPromptVideo,
  onConsumeInjectedPromptVideo,
  injectedAudioClip,
  onConsumeInjectedAudioClip,
  onSwitchToStoryline,
  onSwitchTab,
  downloadedItems = [],
  selectedAiEngine,
  onChangeAiEngine,
  onOpenAgentsChat,
  studioTheme,
  onChangeStudioTheme
}) => {
  const { isOwnerUnlocked } = useOwnerMode();
  const [localAiEngine, setLocalAiEngine] = useState<AiEngineId>(() => getStoredAiEngine());
  const activeAiEngine = selectedAiEngine ?? localAiEngine;
  const handleEngineChange = (next: AiEngineId) => {
    setStoredAiEngine(next);
    setLocalAiEngine(next);
    onChangeAiEngine?.(next);
  };
  const [activeRail, setActiveRail] = useState<RailTab>("media");
  const [mediaTab, setMediaTab] = useState<MediaFilterType>("video");
  const [localTheme, setLocalTheme] = useState<StudioThemeId>(() => getStoredStudioTheme());
  const activeTheme = studioTheme ?? localTheme;

  const {
    headerRef,
    autoHideEnabled,
    isToolbarVisible,
    revealToolbar,
    toggleAutoHide,
    headerInteractionProps
  } = useToolbarAutoHide();
  const activeThemeMeta = STUDIO_THEMES.find((t) => t.id === activeTheme) || STUDIO_THEMES[0];
  const handleCycleTheme = () => {
    const idx = STUDIO_THEMES.findIndex((t) => t.id === activeTheme);
    const next = STUDIO_THEMES[(idx + 1) % STUDIO_THEMES.length];
    applyStudioTheme(next.id);
    setLocalTheme(next.id);
    onChangeStudioTheme?.(next.id);
    showNotice(`បានប្តូរ Theme Style ទៅ "${next.khmerName}"`);
  };

  // Custom TTS & Live Voice Recording states
  const [customTtsText, setCustomTtsText] = useState<string>("");
  const [customTtsCharId, setCustomTtsCharId] = useState<string>(CHARACTERS[0]?.id || "piseth");
  const [isRecordingMic, setIsRecordingMic] = useState<boolean>(false);
  const [micTargetTrack, setMicTargetTrack] = useState<"audio" | "music">("audio");
  const [micRecordSec, setMicRecordSec] = useState<number>(0);
  const micRecorderRef = useRef<MediaRecorder | null>(null);
  const micChunksRef = useRef<BlobPart[]>([]);
  const micTimerRef = useRef<number | null>(null);

  const timelineClipsRef = useRef<TimelineClip[]>(timelineClips);
  useEffect(() => {
    timelineClipsRef.current = timelineClips;
  }, [timelineClips]);

  const [undoStack, setUndoStack] = useState<TimelineClip[][]>([]);
  const [redoStack, setRedoStack] = useState<TimelineClip[][]>([]);

  const [selectedSceneId, setSelectedSceneId] = useState<string>(project.scenes[0]?.id || "");
  const [cinemaFormat, setCinemaFormat] = useState<CinemaFormat>("widescreen_169");

  // Playback & Timing (strictly driven by actual timeline clips; 0 when empty)
  const [currentTime, setCurrentTime] = useState<number>(0);
  const totalDuration = timelineClips.reduce((m, c) => Math.max(m, c.startTime + c.duration), 0);
  const hasPlayableClips =
    totalDuration > 0 &&
    timelineClips.some((c) => !c.muted && !trackStates[c.trackId]?.hidden);
  const hasAnyVisualClip = timelineClips.some(
    (c) =>
      !c.muted &&
      !trackStates[c.trackId]?.hidden &&
      (c.trackId === "video" ||
        c.trackId === "visualizer" ||
        c.trackId === "sticker" ||
        c.trackId === "text")
  );
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [pixelsPerSecond, setPixelsPerSecond] = useState<number>(48);
  const [snapEnabled, setSnapEnabled] = useState<boolean>(true);
  const [dragOverTrack, setDragOverTrack] = useState<TrackId | null>(null);

  // Auto-stop playback immediately if timeline becomes empty or unplayable
  useEffect(() => {
    if (!hasPlayableClips && isPlaying) {
      setIsPlaying(false);
    }
    if (totalDuration === 0 && currentTime !== 0) {
      setCurrentTime(0);
    } else if (totalDuration > 0 && currentTime > totalDuration) {
      setCurrentTime(totalDuration);
    }
  }, [hasPlayableClips, isPlaying, totalDuration, currentTime]);

  const timelineDragRef = useRef<{
    mode: "move" | "trim-left" | "trim-right";
    clipId: string;
    startX: number;
    origStartTime: number;
    origDuration: number;
    historySaved: boolean;
  } | null>(null);
  const timelineLaneAreaRef = useRef<HTMLDivElement | null>(null);
  const canvasLayerDragRef = useRef<{
    clipId: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    historySaved: boolean;
  } | null>(null);

  // Resolution, Color & Adjustments
  const [activeResIndex, setActiveResIndex] = useState<number>(0);
  const [activeFilterId, setActiveFilterId] = useState<CinemaFilterId>("pure_8k");
  const [grainAmount, setGrainAmount] = useState<number>(0.02);
  const [vignetteAmount, setVignetteAmount] = useState<number>(0.16);
  const [brightnessAdj, setBrightnessAdj] = useState<number>(100);
  const [contrastAdj, setContrastAdj] = useState<number>(100);
  const [saturateAdj, setSaturateAdj] = useState<number>(100);

  // Video Player & Export Refs
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const previewVideoRef = useRef<HTMLVideoElement | null>(null);
  const exportCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const activeAudioPlayersRef = useRef<Map<string, HTMLAudioElement>>(new Map());
  const musicAudioCtxRef = useRef<AudioContext | null>(null);
  const musicAudioBufferCacheRef = useRef<Map<string, AudioBuffer>>(new Map());
  const activeMusicNodesRef = useRef<
    Map<string, { source: AudioBufferSourceNode; gain: GainNode; mediaUrl: string; loop: boolean }>
  >(new Map());
  const [canvasRefreshTick, setCanvasRefreshTick] = useState<number>(0);

  // UI Feedback
  const [audioGenLoading, setAudioGenLoading] = useState<boolean>(false);
  const [studioNotice, setStudioNotice] = useState<string | null>(null);
  const [studioError, setStudioError] = useState<string | null>(null);

  // Export Modal
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportStatusText, setExportStatusText] = useState("");

  const showNotice = (msg: string) => {
    setStudioNotice(msg);
    setTimeout(() => setStudioNotice(null), 3500);
  };

  // Inject video generated from PromptVideoStudio into Track 1
  const lastInjectedIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (!injectedPromptVideo || lastInjectedIdRef.current === injectedPromptVideo.id) return;
    lastInjectedIdRef.current = injectedPromptVideo.id;

    const mType: "video" | "image" = injectedPromptVideo.mediaType === "image" ? "image" : "video";
    const extLabel = mType === "image" ? "png" : "mp4";

    const newClip: TimelineClip = {
      id: `clip-prompt-${injectedPromptVideo.id}`,
      trackId: "video",
      name: `${injectedPromptVideo.title.slice(0, 18)}.${extLabel}`,
      startTime: 0,
      duration: injectedPromptVideo.duration,
      color: mType === "image" ? "#F59E0B" : "#0891B2",
      mediaType: mType,
      mediaUrl: injectedPromptVideo.url,
      opacity: 1,
      scale: 1,
      speed: 1,
      transition: "dissolve"
    };

    setTimelineClips((prev) => {
      const nonVideo = prev.filter((c) => c.trackId !== "video");
      return [newClip, ...nonVideo];
    });
    setMediaAssets((prev) => [
      {
        id: `asset-prompt-${injectedPromptVideo.id}`,
        name: `${injectedPromptVideo.title.slice(0, 20)}.${extLabel}`,
        type: mType,
        url: injectedPromptVideo.url,
        duration: injectedPromptVideo.duration
      },
      ...prev
    ]);
    setSelectedClipId(newClip.id);
    setCurrentTime(0);
    setIsPlaying(true);
    setStudioNotice(`បានបញ្ចូល "${injectedPromptVideo.title}" ទៅក្នុង Timeline រួចរាល់!`);
    onConsumeInjectedPromptVideo?.();
  }, [injectedPromptVideo, onConsumeInjectedPromptVideo]);

  // Inject audio / Foley mix generated from CinemaStudio into Voice or Music track
  const lastInjectedAudioIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (!injectedAudioClip || lastInjectedAudioIdRef.current === injectedAudioClip.id) return;
    lastInjectedAudioIdRef.current = injectedAudioClip.id;

    const targetTrack: TrackId = injectedAudioClip.targetTrack === "music" ? "music" : "audio";
    const newAudioClip: TimelineClip = {
      id: `clip-cinema-audio-${injectedAudioClip.id}`,
      trackId: targetTrack,
      name: `${injectedAudioClip.title.slice(0, 20)}.wav`,
      startTime: 0,
      duration: injectedAudioClip.duration,
      color: targetTrack === "music" ? "#A855F7" : "#10B981",
      mediaType: "audio",
      mediaUrl: injectedAudioClip.url,
      volume: 1,
      loopMode: targetTrack === "music" ? "clip" : "none",
      autoDuck: targetTrack === "music"
    };

    setTimelineClips((prev) => [...prev, newAudioClip]);
    setMediaAssets((prev) => [
      {
        id: `asset-cinema-audio-${injectedAudioClip.id}`,
        name: `${injectedAudioClip.title.slice(0, 22)}.wav`,
        type: "audio",
        category: targetTrack === "music" ? "ambient_music" : "voice",
        url: injectedAudioClip.url,
        duration: injectedAudioClip.duration
      },
      ...prev
    ]);
    setSelectedClipId(newAudioClip.id);
    setStudioNotice(`បានបញ្ចូលសំឡេង "${injectedAudioClip.title}" ទៅក្នុង Track រួចរាល់!`);
    onConsumeInjectedAudioClip?.();
  }, [injectedAudioClip, onConsumeInjectedAudioClip]);

  // Push history cleanly before mutating timelineClips (safe under React StrictMode)
  const updateClipsWithHistory = useCallback(
    (updater: (prev: TimelineClip[]) => TimelineClip[]) => {
      const snapshot = timelineClipsRef.current;
      const next = updater(snapshot);
      timelineClipsRef.current = next;
      setUndoStack((u) => [...u.slice(-19), snapshot]);
      setRedoStack([]);
      setTimelineClips(next);
    },
    [setTimelineClips]
  );

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setRedoStack((r) => [...r, timelineClips]);
    setUndoStack((u) => u.slice(0, -1));
    timelineClipsRef.current = prev;
    setTimelineClips(prev);
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setUndoStack((u) => [...u, timelineClips]);
    setRedoStack((r) => r.slice(0, -1));
    timelineClipsRef.current = next;
    setTimelineClips(next);
  };

  // Sync if project scenes change externally (e.g. from Story Generator or Batch Importer)
  useEffect(() => {
    if (project.scenes.length > 0 && !project.scenes.some((s) => s.id === selectedSceneId)) {
      setSelectedSceneId(project.scenes[0].id);
    }
  }, [project.scenes, selectedSceneId]);

  const handleSyncProjectToTimeline = () => {
    const built = buildInitialTimelineFromProject(project);
    if (built.length === 0) {
      setStudioError("សាច់រឿងបច្ចុប្បន្នមិនទាន់មានឈុតវីដេអូ ឬសំឡេងពិតទេ — សូមបង្កើតវីដេអូ AI ឬសំឡេងជាមុនសិន!");
      return;
    }
    updateClipsWithHistory(() => built);
    setCurrentTime(0);
    showNotice(`បាននាំចូល ${built.length} clips ពីសាច់រឿងចូល Timeline រួចរាល់`);
  };

  const currentFilter = CINEMA_FILTERS.find((f) => f.id === activeFilterId) || CINEMA_FILTERS[0];
  const currentRes = RESOLUTION_PRESETS[activeResIndex] || RESOLUTION_PRESETS[0];
  const selectedClip = timelineClips.find((c) => c.id === selectedClipId);

  const activeVideoClip = !trackStates.video.hidden
    ? timelineClips.find(
        (c) =>
          c.trackId === "video" &&
          !c.muted &&
          currentTime >= c.startTime &&
          currentTime <= c.startTime + c.duration
      )
    : undefined;

  const activeTextClips = !trackStates.text.hidden
    ? timelineClips.filter(
        (c) =>
          c.trackId === "text" &&
          !c.muted &&
          currentTime >= c.startTime &&
          currentTime <= c.startTime + c.duration
      )
    : [];
  const activeTextClip = activeTextClips[0];

  const activeStickerClips = !trackStates.sticker.hidden
    ? timelineClips.filter(
        (c) =>
          c.trackId === "sticker" &&
          !c.muted &&
          c.mediaUrl &&
          currentTime >= c.startTime &&
          currentTime <= c.startTime + c.duration
      )
    : [];

  const activeEffectClip = !trackStates.effect.hidden
    ? timelineClips.find(
        (c) =>
          c.trackId === "effect" &&
          !c.muted &&
          currentTime >= c.startTime &&
          currentTime <= c.startTime + c.duration
      )
    : undefined;
  const effectiveEffectId =
    activeEffectClip?.effectId && activeEffectClip.effectId !== "none"
      ? activeEffectClip.effectId
      : undefined;
  const effectiveFxIntensity = activeEffectClip?.fxIntensity ?? 1;

  const activeVisualizerClips = !trackStates.visualizer.hidden
    ? timelineClips.filter(
        (c) =>
          c.trackId === "visualizer" &&
          !c.muted &&
          currentTime >= c.startTime &&
          currentTime <= c.startTime + c.duration
      )
    : [];

  const matchedScene = project.scenes.find(
    (s) => s.id === (activeTextClip?.sceneId || activeVideoClip?.sceneId)
  );
  const currentScene: Scene = matchedScene || {
    id: activeTextClip?.id || activeVideoClip?.id || "active-scene",
    characterId: activeTextClip?.characterId || activeVideoClip?.characterId || "piseth",
    emotion: "អនាគត",
    text: activeTextClip?.text || ""
  };

  const isActiveVideoRealVideo =
    !trackStates.video.hidden &&
    activeVideoClip?.mediaType === "video" &&
    Boolean(activeVideoClip?.mediaUrl);

  // Sync <video> element src, audio volume/mute & time when activeVideoClip is a real video
  useEffect(() => {
    const vid = previewVideoRef.current;
    if (!vid) return;

    if (!isActiveVideoRealVideo || !activeVideoClip?.mediaUrl) {
      if (!vid.paused) vid.pause();
      return;
    }

    if (vid.getAttribute("data-src") !== activeVideoClip.mediaUrl) {
      vid.src = activeVideoClip.mediaUrl;
      vid.setAttribute("data-src", activeVideoClip.mediaUrl);
    }

    const clipLocalTime = Math.max(0, (currentTime - activeVideoClip.startTime) * (activeVideoClip.speed || 1));
    vid.playbackRate = activeVideoClip.speed || 1;
    vid.muted = Boolean(trackStates.video.muted || activeVideoClip.muted);
    vid.volume = Math.max(0, Math.min(1, activeVideoClip.volume ?? 1));

    if (isPlaying) {
      if (Math.abs(vid.currentTime - clipLocalTime) > 0.35) {
        vid.currentTime = clipLocalTime;
      }
      if (vid.paused) {
        vid.play().catch(() => {});
      }
    } else {
      if (!vid.paused) vid.pause();
      if (Math.abs(vid.currentTime - clipLocalTime) > 0.08) {
        vid.currentTime = clipLocalTime;
      }
    }
  }, [
    isActiveVideoRealVideo,
    activeVideoClip?.mediaUrl,
    activeVideoClip?.startTime,
    activeVideoClip?.speed,
    activeVideoClip?.muted,
    activeVideoClip?.volume,
    trackStates.video.muted,
    currentTime,
    isPlaying
  ]);

  // Automatically resize "fill_timeline" ambient music clips to match overall timeline span
  useEffect(() => {
    const nonFillMaxEnd = timelineClips
      .filter((c) => !(c.trackId === "music" && c.loopMode === "fill_timeline"))
      .reduce((m, c) => Math.max(m, c.startTime + c.duration), 0);

    if (nonFillMaxEnd <= 0) return;

    const needsUpdate = timelineClips.some(
      (c) =>
        c.trackId === "music" &&
        c.loopMode === "fill_timeline" &&
        Math.abs(c.startTime + c.duration - nonFillMaxEnd) > 0.15
    );
    if (needsUpdate) {
      setTimelineClips((prev) =>
        prev.map((c) =>
          c.trackId === "music" && c.loopMode === "fill_timeline"
            ? { ...c, duration: Math.max(2, Number((nonFillMaxEnd - c.startTime).toFixed(2))) }
            : c
        )
      );
    }
  }, [timelineClips, setTimelineClips]);

  // Helper to stop all live Web Audio ambient music nodes
  const stopAllLiveMusicNodes = useCallback(() => {
    activeMusicNodesRef.current.forEach(({ source }) => {
      try {
        source.stop();
        source.disconnect();
      } catch {
        // ignore already stopped
      }
    });
    activeMusicNodesRef.current.clear();
  }, []);

  // Smooth 60fps requestAnimationFrame Playback Loop + Dialogue & Loopable Ambient Music Sync
  useEffect(() => {
    if (!isPlaying || !hasPlayableClips || totalDuration <= 0) {
      activeAudioPlayersRef.current.forEach((a) => a.pause());
      activeAudioPlayersRef.current.clear();
      stopAllLiveMusicNodes();
      return;
    }

    let rafId = 0;
    let cancelled = false;
    const startTimeStamp = performance.now() - currentTime * 1000;

    const ensureMusicContext = () => {
      if (!musicAudioCtxRef.current || musicAudioCtxRef.current.state === "closed") {
        const Ctx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        musicAudioCtxRef.current = new Ctx();
      }
      if (musicAudioCtxRef.current.state === "suspended") {
        musicAudioCtxRef.current.resume().catch(() => {});
      }
      return musicAudioCtxRef.current;
    };

    const startMusicClipNode = async (mc: TimelineClip, elapsedSec: number) => {
      if (!mc.mediaUrl || activeMusicNodesRef.current.has(mc.id)) return;
      try {
        const ctx = ensureMusicContext();
        let buffer = musicAudioBufferCacheRef.current.get(mc.mediaUrl);
        if (!buffer) {
          const resp = await fetch(mc.mediaUrl);
          const arr = await resp.arrayBuffer();
          buffer = await ctx.decodeAudioData(arr);
          musicAudioBufferCacheRef.current.set(mc.mediaUrl, buffer);
        }
        if (cancelled || activeMusicNodesRef.current.has(mc.id)) return;

        const shouldLoop = mc.loop !== false && mc.loopMode !== "none";
        const src = ctx.createBufferSource();
        src.buffer = buffer;
        src.loop = shouldLoop;
        if (shouldLoop) {
          src.loopStart = 0;
          src.loopEnd = buffer.duration;
        }
        src.playbackRate.value = mc.speed || 1;

        const gainNode = ctx.createGain();
        gainNode.gain.setValueAtTime(Math.max(0, Math.min(1, mc.volume ?? 0.45)), ctx.currentTime);
        src.connect(gainNode);
        gainNode.connect(ctx.destination);

        const localElapsed = Math.max(0, elapsedSec - mc.startTime) * (mc.speed || 1);
        const offset = shouldLoop ? localElapsed % buffer.duration : Math.min(buffer.duration, localElapsed);
        if (shouldLoop || localElapsed < buffer.duration) {
          src.start(0, offset);
          activeMusicNodesRef.current.set(mc.id, {
            source: src,
            gain: gainNode,
            mediaUrl: mc.mediaUrl,
            loop: shouldLoop
          });
        }
      } catch {
        // Ignore transient decode issue
      }
    };

    const tick = () => {
      const elapsed = (performance.now() - startTimeStamp) / 1000;
      if (elapsed >= totalDuration) {
        setCurrentTime(0);
        setIsPlaying(false);
        activeAudioPlayersRef.current.forEach((a) => a.pause());
        activeAudioPlayersRef.current.clear();
        stopAllLiveMusicNodes();
        return;
      }

      setCurrentTime(elapsed);

      const clipsSnapshot = timelineClipsRef.current;

      // 1. Voice / Dialogue Audio Clips
      const activeAudioClips =
        trackStates.audio.muted || trackStates.audio.hidden
          ? []
          : clipsSnapshot.filter(
              (c) =>
                c.trackId === "audio" &&
                !c.muted &&
                Boolean(c.mediaUrl) &&
                elapsed >= c.startTime &&
                elapsed <= c.startTime + c.duration
            );

      activeAudioPlayersRef.current.forEach((aud, id) => {
        const match = activeAudioClips.find((c) => c.id === id);
        if (!match) {
          aud.pause();
          activeAudioPlayersRef.current.delete(id);
        } else {
          aud.volume = Math.max(0, Math.min(1, match.volume ?? 1));
          aud.playbackRate = match.speed ?? 1;
        }
      });

      for (const ac of activeAudioClips) {
        if (!ac.mediaUrl) continue;
        let aud = activeAudioPlayersRef.current.get(ac.id);
        if (!aud) {
          aud = new Audio(ac.mediaUrl);
          aud.volume = Math.max(0, Math.min(1, ac.volume ?? 1));
          aud.playbackRate = ac.speed ?? 1;
          aud.currentTime = Math.max(0, elapsed - ac.startTime);
          aud.play().catch(() => {});
          activeAudioPlayersRef.current.set(ac.id, aud);
        }
      }

      // 2. Ambient Background Music Clips (Looping, Fades, Live Volume, Auto-Duck under Dialogue)
      const hasActiveDialogue = activeAudioClips.length > 0;
      const activeMusicClips =
        trackStates.music?.muted || trackStates.music?.hidden
          ? []
          : clipsSnapshot.filter(
              (c) =>
                c.trackId === "music" &&
                !c.muted &&
                Boolean(c.mediaUrl) &&
                elapsed >= c.startTime &&
                elapsed <= c.startTime + c.duration
            );

      activeMusicNodesRef.current.forEach((entry, id) => {
        const match = activeMusicClips.find((c) => c.id === id);
        const shouldLoop = match ? match.loop !== false && match.loopMode !== "none" : false;
        if (!match || entry.mediaUrl !== match.mediaUrl || entry.loop !== shouldLoop) {
          try {
            entry.source.stop();
            entry.source.disconnect();
          } catch {
            // ignore
          }
          activeMusicNodesRef.current.delete(id);
        } else if (musicAudioCtxRef.current) {
          const baseVol = Math.max(0, Math.min(1, match.volume ?? 0.45));
          const localT = Math.max(0, elapsed - match.startTime);
          const remainingT = Math.max(0, match.startTime + match.duration - elapsed);
          const fadeInSec = Math.max(0, match.fadeIn ?? 0.8);
          const fadeOutSec = Math.max(0, match.fadeOut ?? 1.2);
          let env = 1;
          if (fadeInSec > 0 && localT < fadeInSec) env *= localT / fadeInSec;
          if (fadeOutSec > 0 && remainingT < fadeOutSec) env *= remainingT / fadeOutSec;
          const duckFactor = match.autoDuck !== false && hasActiveDialogue ? 0.42 : 1.0;
          entry.gain.gain.setTargetAtTime(baseVol * env * duckFactor, musicAudioCtxRef.current.currentTime, 0.08);
          entry.source.playbackRate.value = match.speed || 1;
        }
      });

      for (const mc of activeMusicClips) {
        if (!activeMusicNodesRef.current.has(mc.id)) {
          void startMusicClipNode(mc, elapsed);
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      stopAllLiveMusicNodes();
    };
  }, [
    isPlaying,
    hasPlayableClips,
    totalDuration,
    trackStates.audio.muted,
    trackStates.audio.hidden,
    trackStates.music?.muted,
    trackStates.music?.hidden,
    stopAllLiveMusicNodes
  ]);

  // Global Mouse Drag & Edge-Trim Handlers for Timeline Clips & Monitor Layers
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (timelineDragRef.current) {
        const drag = timelineDragRef.current;
        const deltaSec = (e.clientX - drag.startX) / pixelsPerSecond;
        const snapVal = (v: number) => (snapEnabled ? Math.round(v * 4) / 4 : Math.round(v * 20) / 20);

        if (!drag.historySaved) {
          setUndoStack((u) => [...u.slice(-19), timelineClipsRef.current]);
          setRedoStack([]);
          drag.historySaved = true;
        }
        setTimelineClips((prev) =>
          prev.map((c) => {
            if (c.id !== drag.clipId) return c;
            if (drag.mode === "move") {
              const nextStart = Math.max(0, snapVal(drag.origStartTime + deltaSec));
              return { ...c, startTime: nextStart };
            }
            if (drag.mode === "trim-left") {
              const origEnd = drag.origStartTime + drag.origDuration;
              const nextStart = Math.max(0, Math.min(origEnd - 0.5, snapVal(drag.origStartTime + deltaSec)));
              return { ...c, startTime: nextStart, duration: Math.max(0.5, origEnd - nextStart) };
            }
            const nextDur = Math.max(0.5, snapVal(drag.origDuration + deltaSec));
            return { ...c, duration: nextDur };
          })
        );
      } else if (canvasLayerDragRef.current && previewCanvasRef.current) {
        const cdrag = canvasLayerDragRef.current;
        const rect = previewCanvasRef.current.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return;
        const dx = (e.clientX - cdrag.startX) / rect.width;
        const dy = (e.clientY - cdrag.startY) / rect.height;
        const nx = Math.max(0.05, Math.min(0.95, Number((cdrag.origX + dx).toFixed(3))));
        const ny = Math.max(0.06, Math.min(0.94, Number((cdrag.origY + dy).toFixed(3))));
        if (!cdrag.historySaved) {
          setUndoStack((u) => [...u.slice(-19), timelineClipsRef.current]);
          setRedoStack([]);
          cdrag.historySaved = true;
        }
        setTimelineClips((prev) =>
          prev.map((c) => (c.id === cdrag.clipId ? { ...c, x: nx, y: ny } : c))
        );
      }
    };

    const handleMouseUp = () => {
      timelineDragRef.current = null;
      canvasLayerDragRef.current = null;
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, [pixelsPerSecond, snapEnabled, setTimelineClips]);

  // Redraw Canvas Overlay / Visual Frame
  useEffect(() => {
    if (!previewCanvasRef.current) return;

    const customFilter = {
      ...currentFilter,
      grainIntensity: grainAmount,
      vignette: vignetteAmount
    };

    const previewRes = {
      ...currentRes,
      width: currentRes.aspectRatio === "9:16" ? 720 : 1280,
      height: currentRes.aspectRatio === "9:16" ? 1280 : 720
    };

    const triggerRedraw = () => setCanvasRefreshTick((t) => t + 1);

    const stickerFrames = activeStickerClips
      .map((st) => {
        const img = getCachedImage(st.mediaUrl, triggerRedraw);
        if (!img) return null;
        return {
          image: img,
          x: st.x ?? 0.12,
          y: st.y ?? 0.22,
          scale: st.scale ?? 1,
          opacity: st.opacity ?? 0.95,
          rotation: st.rotation ?? 0,
          stickerMotion: st.stickerMotion || "none",
          elapsedSec: Math.max(0, currentTime - st.startTime),
          clipProgress: Math.max(0, Math.min(1, (currentTime - st.startTime) / Math.max(0.1, st.duration)))
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    const textLayers: TextOverlayLayer[] = activeTextClips.map((tc) => ({
      id: tc.id,
      text: tc.text || tc.name,
      x: tc.x ?? 0.5,
      y: tc.y ?? (currentRes.aspectRatio === "9:16" ? 0.78 : 0.82),
      scale: tc.scale ?? 1,
      opacity: tc.opacity ?? 1,
      rotation: tc.rotation ?? 0,
      fontFamily: tc.fontFamily || "khmer_sans",
      fontSize: tc.fontSize ?? (currentRes.aspectRatio === "9:16" ? 40 : 42),
      textColor: tc.textColor || "#F8FAFC",
      strokeColor: tc.strokeColor || "rgba(2, 4, 12, 0.95)",
      bgBoxStyle: tc.bgBoxStyle || "none",
      textAlign: tc.textAlign || "center",
      textMotion: tc.textMotion || "fade_pop",
      elapsedSec: Math.max(0, currentTime - tc.startTime),
      clipProgress: Math.max(0, Math.min(1, (currentTime - tc.startTime) / Math.max(0.1, tc.duration)))
    }));

    let mediaForCanvas: HTMLImageElement | HTMLVideoElement | null = null;
    if (!trackStates.video.hidden && activeVideoClip) {
      if (isActiveVideoRealVideo && previewVideoRef.current && previewVideoRef.current.readyState >= 2) {
        mediaForCanvas = previewVideoRef.current;
      } else if (activeVideoClip.mediaType === "image" && activeVideoClip.mediaUrl) {
        mediaForCanvas = getCachedImage(activeVideoClip.mediaUrl, triggerRedraw) || null;
      } else if (activeVideoClip.mediaType === "video") {
        mediaForCanvas = null;
      }
    }

    const visualizerLayers: VisualizerOverlayLayer[] = activeVisualizerClips.map((vc) => ({
      id: vc.id,
      presetId: vc.visualizerPresetId || "angkor_wat_ring",
      x: vc.x ?? 0.5,
      y: vc.y ?? (currentRes.aspectRatio === "9:16" ? 0.52 : 0.5),
      scale: vc.scale ?? 1,
      opacity: vc.opacity ?? 0.94,
      primaryColor: vc.visualizerColor || "#22D3EE",
      secondaryColor: vc.visualizerSecondaryColor || "#E879F9",
      elapsedSec: Math.max(0, currentTime - vc.startTime),
      audioEnergy: isPlaying ? 0.95 + Math.sin(currentTime * 6.5) * 0.25 : 0.72,
      label: vc.name
    }));

    const phase = totalDuration > 0 ? (currentTime / totalDuration) % 1 : 0;
    renderMasterCanvasFrame(
      previewCanvasRef.current,
      currentScene,
      brandConfig,
      customFilter,
      previewRes,
      mediaForCanvas,
      phase,
      stickerFrames,
      effectiveEffectId,
      project.eraRealm,
      project.characterBible,
      cinemaFormat,
      textLayers,
      effectiveFxIntensity,
      activeVideoClip
        ? {
            opacity: activeVideoClip.opacity ?? 1,
            scale: activeVideoClip.scale ?? 1,
            rotation: activeVideoClip.rotation ?? 0
          }
        : undefined,
      visualizerLayers
    );
  }, [
    currentTime,
    isPlaying,
    currentFilter,
    currentRes,
    grainAmount,
    vignetteAmount,
    brandConfig,
    activeTextClip,
    activeTextClips,
    activeVideoClip,
    activeStickerClips,
    activeVisualizerClips,
    effectiveEffectId,
    effectiveFxIntensity,
    trackStates.video.hidden,
    isActiveVideoRealVideo,
    totalDuration,
    canvasRefreshTick,
    project.eraRealm,
    project.characterBible,
    cinemaFormat
  ]);

  // Real Upload Media handler
  const handleUploadMedia = (e: React.ChangeEvent<HTMLInputElement>, forceAsSticker = false) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const fileUrl = URL.createObjectURL(file);
    if (file.type.startsWith("image/")) {
      setMediaAssets((prev) => [
        { id: `asset-${Date.now()}`, name: file.name, type: "image", url: fileUrl, thumbnail: fileUrl },
        ...prev
      ]);

      const newClip: TimelineClip = {
        id: `clip-${Date.now()}`,
        trackId: forceAsSticker ? "sticker" : "video",
        name: file.name,
        startTime: currentTime,
        duration: 4,
        color: forceAsSticker ? "#D97706" : "#0891B2",
        mediaType: "image",
        mediaUrl: fileUrl,
        scale: forceAsSticker ? 0.9 : 1,
        x: 0.14,
        y: 0.22,
        opacity: 1
      };
      updateClipsWithHistory((prev) => [...prev, newClip]);
      setSelectedClipId(newClip.id);
      showNotice(`បានបន្ថែមរូបភាព "${file.name}" ចូល Timeline!`);
    } else if (file.type.startsWith("video/")) {
      const probe = document.createElement("video");
      probe.preload = "metadata";
      probe.onloadedmetadata = () => {
        const realDur =
          Number.isFinite(probe.duration) && probe.duration > 0.4
            ? Number(probe.duration.toFixed(2))
            : 6;
        setMediaAssets((prev) => [
          { id: `asset-${Date.now()}`, name: file.name, type: "video", url: fileUrl, duration: realDur },
          ...prev
        ]);
        const newClip: TimelineClip = {
          id: `clip-${Date.now()}`,
          trackId: "video",
          name: file.name,
          startTime: currentTime,
          duration: realDur,
          color: "#0891B2",
          mediaType: "video",
          mediaUrl: fileUrl,
          scale: 1,
          opacity: 1,
          speed: 1,
          volume: 1
        };
        updateClipsWithHistory((prev) => [...prev, newClip]);
        setSelectedClipId(newClip.id);
        showNotice(`បានបន្ថែមវីដេអូ "${file.name}" (${realDur.toFixed(1)}s) ចូល Timeline!`);
      };
      probe.onerror = () => {
        setMediaAssets((prev) => [
          { id: `asset-${Date.now()}`, name: file.name, type: "video", url: fileUrl, duration: 6 },
          ...prev
        ]);
        const newClip: TimelineClip = {
          id: `clip-${Date.now()}`,
          trackId: "video",
          name: file.name,
          startTime: currentTime,
          duration: 6,
          color: "#0891B2",
          mediaType: "video",
          mediaUrl: fileUrl,
          scale: 1,
          opacity: 1,
          speed: 1,
          volume: 1
        };
        updateClipsWithHistory((prev) => [...prev, newClip]);
        setSelectedClipId(newClip.id);
      };
      probe.src = fileUrl;
    } else if (file.type.startsWith("audio/")) {
      const probe = new Audio(fileUrl);
      probe.onloadedmetadata = () => {
        const realDur =
          Number.isFinite(probe.duration) && probe.duration > 0.4
            ? Number(probe.duration.toFixed(2))
            : 5;
        setMediaAssets((prev) => [
          { id: `asset-${Date.now()}`, name: file.name, type: "audio", url: fileUrl, duration: realDur },
          ...prev
        ]);
        const newClip: TimelineClip = {
          id: `clip-${Date.now()}`,
          trackId: "audio",
          name: file.name,
          startTime: currentTime,
          duration: realDur,
          color: "#059669",
          mediaType: "audio",
          mediaUrl: fileUrl,
          volume: 1,
          speed: 1
        };
        updateClipsWithHistory((prev) => [...prev, newClip]);
        setSelectedClipId(newClip.id);
        showNotice(`បានបន្ថែមសំឡេង "${file.name}" (${realDur.toFixed(1)}s) ចូល Timeline!`);
      };
      probe.src = fileUrl;
    }
    e.target.value = "";
  };

  // Add Real Image Sticker to Timeline
  const handleAddRealSticker = (name: string, imageUrl: string) => {
    const newClip: TimelineClip = {
      id: `clip-sticker-${Date.now()}`,
      trackId: "sticker",
      name,
      startTime: currentTime,
      duration: 5,
      color: "#D97706",
      mediaType: "image",
      mediaUrl: imageUrl,
      x: 0.12,
      y: 0.22,
      scale: 0.9,
      opacity: 0.96
    };
    updateClipsWithHistory((prev) => [...prev, newClip]);
    setSelectedClipId(newClip.id);
    showNotice(`បានបន្ថែមរូបភាព Sticker "${name}" លើ Timeline!`);
  };

  // Real Khmer TTS Character Clip Insertion
  const handleSynthesizeVoiceToTimeline = async (charId: string) => {
    const char = getCharacter(charId);
    const matchingScene = project.scenes.find((s) => s.characterId === charId) || project.scenes[0];
    if (!matchingScene?.text?.trim()) {
      setStudioError("សូមសរសេរអត្ថបទសន្ទនាក្នុង Storyline ជាមុនសិន មុននឹងសំយោគសំឡេងតួអង្គ!");
      return;
    }
    const lineText = matchingScene.text.trim();

    setAudioGenLoading(true);
    setStudioError(null);
    try {
      const res = await synthesizeSceneAudio(
        {
          id: `tts-${Date.now()}`,
          characterId: charId,
          emotion: matchingScene?.emotion || "ស្ងប់ស្ងាត់",
          text: lineText
        },
        STUDIO_PRESETS.cinematic
      );

      const newAudioClip: TimelineClip = {
        id: `clip-aud-${Date.now()}`,
        trackId: "audio",
        name: `${char.khmerName}_96k.wav`,
        startTime: currentTime,
        duration: res.duration,
        color: "#059669",
        mediaType: "audio",
        mediaUrl: res.audioUrl,
        characterId: charId,
        volume: 1,
        speed: 1
      };
      updateClipsWithHistory((prev) => [...prev, newAudioClip]);
      setSelectedClipId(newAudioClip.id);
      showNotice(`បានសំយោគសំឡេង ${char.khmerName} ចូល Timeline (${res.duration.toFixed(1)}s)!`);
    } catch (e: any) {
      setStudioError(e?.message || "មិនអាចបង្កើតសំឡេងតួអង្គបានទេ");
    } finally {
      setAudioGenLoading(false);
    }
  };

  // Save Project JSON locally
  const handleSaveProjectJson = () => {
    const payload = JSON.stringify({ project, brandConfig, savedAt: new Date().toISOString() }, null, 2);
    const safeTitle = (project.title || "JK_StudioAi_Project").trim().replace(/\s+/g, "_");
    downloadFile(payload, `${safeTitle}_jika_project.json`, "application/json");
    showNotice("បានរក្សាទុកគម្រោង J.K StudioAi (.JSON) រួចរាល់!");
  };

  // Open Project JSON file
  const handleOpenProjectFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const data = JSON.parse(ev.target?.result as string);
        if (data?.project?.scenes) {
          onUpdateProject(data.project);
          updateClipsWithHistory(() => buildInitialTimelineFromProject(data.project));
          showNotice(`បានផ្ទុកគម្រោង "${data.project.title}" ដោយជោគជ័យ!`);
        } else {
          setStudioError("ឯកសារគម្រោងមិនត្រឹមត្រូវទេ");
        }
      } catch {
        setStudioError("មិនអាចអានឯកសារ JSON គម្រោងបានទេ");
      }
    };
    reader.readAsText(file);
  };

  const handleSplitClip = () => {
    if (!selectedClip) return;
    if (currentTime <= selectedClip.startTime || currentTime >= selectedClip.startTime + selectedClip.duration) {
      setStudioError("សូមរំកិល Playhead ទៅចំកណ្តាល Clip ជាមុនសិនដើម្បីកាត់ជាពីរ (Split)");
      return;
    }

    const firstDuration = currentTime - selectedClip.startTime;
    const secondDuration = selectedClip.duration - firstDuration;

    const firstClip: TimelineClip = { ...selectedClip, duration: firstDuration };
    const secondClip: TimelineClip = {
      ...selectedClip,
      id: `clip-${Date.now()}`,
      name: `${selectedClip.name} (2)`,
      startTime: currentTime,
      duration: secondDuration
    };

    updateClipsWithHistory((prev) =>
      prev.map((c) => (c.id === selectedClip.id ? firstClip : c)).concat(secondClip)
    );
    setSelectedClipId(secondClip.id);
  };

  const handleDuplicateClip = () => {
    if (!selectedClip) return;
    const duplicated: TimelineClip = {
      ...selectedClip,
      id: `clip-${Date.now()}`,
      name: `${selectedClip.name} (ចម្លង)`,
      startTime: selectedClip.startTime + selectedClip.duration + 0.1
    };
    updateClipsWithHistory((prev) => [...prev, duplicated]);
    setSelectedClipId(duplicated.id);
  };

  const handleDeleteClip = useCallback(
    (targetId?: string) => {
      const idToDelete = targetId || selectedClipId;
      if (!idToDelete) return;
      const clip = timelineClips.find((c) => c.id === idToDelete);
      if (clip && trackStates[clip.trackId]?.locked) {
        setStudioError(`Track "${clip.trackId}" ត្រូវបានចាក់សោ! សូមដោះសោមុនលុប។`);
        return;
      }
      updateClipsWithHistory((prev) => prev.filter((c) => c.id !== idToDelete));
      if (selectedClipId === idToDelete) setSelectedClipId(null);
      showNotice(`បានលុប "${clip?.name || "Clip"}" ចេញពី Timeline!`);
    },
    [selectedClipId, timelineClips, trackStates, updateClipsWithHistory]
  );

  // Keyboard shortcuts (Delete / Backspace to remove clip, Space to Play/Pause)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if ((e.key === "Delete" || e.key === "Backspace") && selectedClipId) {
        e.preventDefault();
        handleDeleteClip(selectedClipId);
      } else if (e.code === "Space") {
        e.preventDefault();
        if (!hasPlayableClips) {
          setStudioError("មិនទាន់មាន Video ឬ Audio Clip លើ Timeline ទេ — មិនអាចចាក់បានឡើយ!");
          return;
        }
        setIsPlaying((p) => !p);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedClipId, handleDeleteClip, hasPlayableClips]);

  const handleClearTrack = (trackId: TrackId) => {
    if (trackStates[trackId]?.locked) {
      setStudioError("Track នេះត្រូវបានចាក់សោ! សូមដោះសោជាមុនសិន។");
      return;
    }
    const count = timelineClips.filter((c) => c.trackId === trackId).length;
    if (count === 0) return;
    updateClipsWithHistory((prev) => prev.filter((c) => c.trackId !== trackId));
    if (selectedClip?.trackId === trackId) setSelectedClipId(null);
    showNotice(`បានសម្អាត ${count} clips លើ Track ${trackId} រួចរាល់!`);
  };

  const handleAddTextPresetClip = (
    preset?: (typeof TEXT_MOTION_PRESETS)[number],
    atTime?: number
  ) => {
    const p = preset || TEXT_MOTION_PRESETS[0];
    const newTextClip: TimelineClip = {
      id: `clip-text-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      trackId: "text",
      name: `${p.khmer}`,
      startTime: atTime ?? currentTime,
      duration: 4.5,
      color: "#7C3AED",
      mediaType: "text",
      text: p.sampleText,
      textMotion: p.id,
      fontFamily: p.fontFamily,
      fontSize: 44,
      textColor: p.textColor,
      strokeColor: "#020617",
      bgBoxStyle: p.bgBoxStyle,
      textAlign: "center",
      x: 0.5,
      y: currentRes.aspectRatio === "9:16" ? 0.78 : 0.82,
      scale: 1,
      opacity: 1,
      rotation: 0
    };
    updateClipsWithHistory((prev) => [...prev, newTextClip]);
    setSelectedClipId(newTextClip.id);
    showNotice(`បានបន្ថែម Text Motion "${p.khmer}" លើ Timeline!`);
  };

  const handleAddOrUpdateFluxFxClip = (effectId: string, atTime?: number) => {
    const preset = EFFECT_PRESETS.find((e) => e.id === effectId) || EFFECT_PRESETS[0];
    if (effectId === "none") {
      // If user selects Clear Master, remove active FX clip at playhead or selected FX clip
      if (selectedClip?.trackId === "effect") {
        handleDeleteClip(selectedClip.id);
      } else if (activeEffectClip) {
        handleDeleteClip(activeEffectClip.id);
      }
      return;
    }

    if (selectedClip?.trackId === "effect" && atTime === undefined) {
      updateClipsWithHistory((prev) =>
        prev.map((c) =>
          c.id === selectedClip.id ? { ...c, effectId: preset.id, name: preset.khmer } : c
        )
      );
      showNotice(`បានប្តូរ Flux FX ទៅ "${preset.khmer}"`);
      return;
    }

    const fxClip: TimelineClip = {
      id: `clip-fx-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      trackId: "effect",
      name: preset.khmer,
      startTime: atTime ?? currentTime,
      duration: 5,
      color: "#0284C7",
      mediaType: "text",
      effectId: preset.id,
      fxIntensity: 1
    };
    updateClipsWithHistory((prev) => [...prev, fxClip]);
    setSelectedClipId(fxClip.id);
    showNotice(`បានបញ្ចូល Flux FX "${preset.khmer}" លើ Timeline!`);
  };

  // Real Background Music File Upload Handler

  const handleUploadAmbientMusic = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fileUrl = URL.createObjectURL(file);
    const probe = new Audio(fileUrl);
    const finalize = (realDur: number) => {
      const targetSpan =
        totalDuration > realDur ? Number(totalDuration.toFixed(2)) : realDur;
      setMediaAssets((prev) => [
        {
          id: `asset-music-${Date.now()}`,
          name: file.name,
          type: "audio",
          category: "ambient_music",
          mood: "Custom Upload",
          url: fileUrl,
          duration: realDur
        },
        ...prev
      ]);
      const musicClip: TimelineClip = {
        id: `clip-music-${Date.now()}`,
        trackId: "music",
        name: file.name,
        startTime: 0,
        duration: targetSpan,
        color: "#4338CA",
        mediaType: "audio",
        mediaUrl: fileUrl,
        volume: 0.45,
        speed: 1,
        loop: true,
        loopMode: "fill_timeline",
        autoDuck: true,
        fadeIn: 1.0,
        fadeOut: 1.5
      };
      updateClipsWithHistory((prev) => [...prev, musicClip]);
      setSelectedClipId(musicClip.id);
      showNotice(`បានបញ្ចូលភ្លេង "${file.name}" (${realDur.toFixed(1)}s) លើ Track ភ្លេង Ambient!`);
    };
    probe.onloadedmetadata = () => {
      const dur =
        Number.isFinite(probe.duration) && probe.duration > 0.4
          ? Number(probe.duration.toFixed(2))
          : 12;
      finalize(dur);
    };
    probe.onerror = () => finalize(12);
    probe.src = fileUrl;
    e.target.value = "";
  };

  // Visualizer Clip Insertion
  const handleAddVisualizerClip = (presetId: VisualizerPresetId, atTime?: number) => {
    const meta = VISUALIZER_PRESETS.find((v) => v.id === presetId) || VISUALIZER_PRESETS[0];
    const visClip: TimelineClip = {
      id: `clip-vis-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      trackId: "visualizer",
      name: meta.name,
      startTime: atTime ?? currentTime,
      duration: Math.max(6, totalDuration > 2 ? Number((totalDuration - (atTime ?? currentTime)).toFixed(2)) : 8),
      color: "#A21CAF",
      mediaType: "text",
      visualizerPresetId: meta.id,
      visualizerColor: meta.primaryColor,
      visualizerSecondaryColor: meta.secondaryColor,
      x: 0.5,
      y: currentRes.aspectRatio === "9:16" ? 0.5 : 0.48,
      scale: 1,
      opacity: 0.94
    };
    updateClipsWithHistory((prev) => [...prev, visClip]);
    setSelectedClipId(visClip.id);
    showNotice(`បានបន្ថែម Visualizer "${meta.khmerName}" លើ Timeline!`);
  };

  // Captions Auto-Sync from Project Story
  const handleSyncCaptionsFromStory = () => {
    const validScenes = project.scenes.filter((s) => s.text.trim().length > 0).slice(0, 12);
    if (validScenes.length === 0) {
      handleAddTextPresetClip(TEXT_MOTION_PRESETS[0]);
      return;
    }
    let cursor = 0;
    const captionClips: TimelineClip[] = validScenes.map((sc, idx) => {
      const dur = Math.max(2.5, sc.duration || Math.min(5.5, Math.max(3, sc.text.length * 0.08)));
      const clip: TimelineClip = {
        id: `clip-cap-${sc.id}-${Date.now()}-${idx}`,
        trackId: "text",
        name: `Caption ${idx + 1}`,
        startTime: Number(cursor.toFixed(2)),
        duration: dur,
        color: "#7C3AED",
        mediaType: "text",
        sceneId: sc.id,
        characterId: sc.characterId,
        text: sc.text,
        textMotion: "karaoke_glow",
        fontFamily: "khmer_sans",
        fontSize: 38,
        textColor: "#FFFFFF",
        strokeColor: "#020617",
        bgBoxStyle: "pill_dark",
        textAlign: "center",
        x: 0.5,
        y: currentRes.aspectRatio === "9:16" ? 0.8 : 0.85,
        scale: 1,
        opacity: 1
      };
      cursor += dur;
      return clip;
    });
    updateClipsWithHistory((prev) => [...prev.filter((c) => c.trackId !== "text"), ...captionClips]);
    setSelectedClipId(captionClips[0]?.id || null);
    showNotice(`បានបន្ថែម Captions ${captionClips.length} ឈុតចូល Timeline!`);
  };

  // Custom Text-to-Speech Insertion
  const handleSynthesizeCustomTts = async () => {
    const clean = customTtsText.trim();
    if (!clean) {
      setStudioError("សូមវាយអត្ថបទដែលចង់បំប្លែងជាសំឡេងជាមុនសិន!");
      return;
    }
    const char = getCharacter(customTtsCharId);
    setAudioGenLoading(true);
    setStudioError(null);
    try {
      const res = await synthesizeSceneAudio(
        {
          id: `custom-tts-${Date.now()}`,
          characterId: customTtsCharId,
          emotion: "ធម្មជាតិ",
          text: clean
        },
        STUDIO_PRESETS.cinematic
      );
      const newClip: TimelineClip = {
        id: `clip-tts-${Date.now()}`,
        trackId: "audio",
        name: `TTS_${char.khmerName}.wav`,
        startTime: currentTime,
        duration: res.duration,
        color: "#059669",
        mediaType: "audio",
        mediaUrl: res.audioUrl,
        characterId: customTtsCharId,
        volume: 1,
        speed: 1
      };
      setMediaAssets((prev) => [
        {
          id: `asset-tts-${Date.now()}`,
          name: `TTS_${char.khmerName}.wav`,
          type: "audio",
          category: "voice",
          url: res.audioUrl,
          duration: res.duration
        },
        ...prev
      ]);
      updateClipsWithHistory((prev) => [...prev, newClip]);
      setSelectedClipId(newClip.id);
      showNotice(`បានបង្កើតសំឡេង TTS (${res.duration.toFixed(1)}s) ចូល Timeline!`);
    } catch (e: any) {
      setStudioError(e?.message || "មិនអាចសំយោគសំឡេង TTS បានទេ");
    } finally {
      setAudioGenLoading(false);
    }
  };

  // Separate Audio from Selected/Active Video Clip
  const handleSeparateVideoAudio = async () => {
    const targetVideo =
      (selectedClip?.trackId === "video" && selectedClip.mediaType === "video" ? selectedClip : null) ||
      activeVideoClip ||
      timelineClips.find((c) => c.trackId === "video" && c.mediaType === "video" && c.mediaUrl);

    if (!targetVideo?.mediaUrl) {
      setStudioError("សូមជ្រើសរើស ឬបញ្ចូល Video Clip ជាមុនសិនដើម្បីផ្តាច់សំឡេង!");
      return;
    }
    setAudioGenLoading(true);
    setStudioError(null);
    try {
      const extracted = await extractAudioFromVideoUrlToWav(targetVideo.mediaUrl);
      const sepClip: TimelineClip = {
        id: `clip-sep-${Date.now()}`,
        trackId: "audio",
        name: `Extracted_${targetVideo.name}.wav`,
        startTime: targetVideo.startTime,
        duration: extracted.durationSec || targetVideo.duration,
        color: "#059669",
        mediaType: "audio",
        mediaUrl: extracted.audioUrl,
        volume: 1,
        speed: 1
      };
      setMediaAssets((prev) => [
        {
          id: `asset-sep-${Date.now()}`,
          name: sepClip.name,
          type: "audio",
          category: "voice",
          url: extracted.audioUrl,
          duration: sepClip.duration
        },
        ...prev
      ]);
      updateClipsWithHistory((prev) =>
        prev
          .map((c) => (c.id === targetVideo.id ? { ...c, muted: true } : c))
          .concat(sepClip)
      );
      setSelectedClipId(sepClip.id);
      showNotice(`បានផ្តាច់សំឡេងចេញពី "${targetVideo.name}" ចូល Track សំឡេង!`);
    } catch (err: any) {
      setStudioError(err?.message || "Video Clip នេះមិនមាន Channel សំឡេងសម្រាប់ផ្តាច់ទេ");
    } finally {
      setAudioGenLoading(false);
    }
  };

  // Live Microphone Voice or Music Recording directly onto Timeline Track
  const handleStartMicRecording = async (targetTrack: "audio" | "music" = "audio") => {
    setStudioError(null);
    setMicTargetTrack(targetTrack);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      micChunksRef.current = [];
      rec.ondataavailable = (ev) => {
        if (ev.data.size > 0) micChunksRef.current.push(ev.data);
      };
      rec.onstop = () => {
        stream.getTracks().forEach((tr) => tr.stop());
        const blob = new Blob(micChunksRef.current, { type: "audio/webm" });
        const audioUrl = URL.createObjectURL(blob);
        const probe = new Audio(audioUrl);
        const finalizeRec = (dur: number) => {
          const isMusicTrack = targetTrack === "music";
          const recClip: TimelineClip = {
            id: `clip-mic-${Date.now()}`,
            trackId: targetTrack,
            name: `${isMusicTrack ? "Live_Music" : "Live_Voice"}_${new Date().toLocaleTimeString()}.webm`,
            startTime: currentTime,
            duration: dur,
            color: isMusicTrack ? "#4338CA" : "#059669",
            mediaType: "audio",
            mediaUrl: audioUrl,
            volume: isMusicTrack ? 0.5 : 1,
            speed: 1,
            loop: isMusicTrack,
            loopMode: isMusicTrack ? "clip" : undefined,
            autoDuck: isMusicTrack
          };
          setMediaAssets((prev) => [
            {
              id: `asset-mic-${Date.now()}`,
              name: recClip.name,
              type: "audio",
              category: isMusicTrack ? "ambient_music" : "voice",
              url: audioUrl,
              duration: dur
            },
            ...prev
          ]);
          updateClipsWithHistory((prev) => [...prev, recClip]);
          setSelectedClipId(recClip.id);
          showNotice(
            `បានថត${isMusicTrack ? "ភ្លេងផ្ទាល់" : "សំឡេងផ្ទាល់"} (${dur.toFixed(1)}s) ចូល Timeline!`
          );
        };
        probe.onloadedmetadata = () => {
          const dur =
            Number.isFinite(probe.duration) && probe.duration > 0.4
              ? Number(probe.duration.toFixed(2))
              : Math.max(1.5, micRecordSec || 2);
          finalizeRec(dur);
        };
        probe.onerror = () => finalizeRec(Math.max(1.5, micRecordSec || 2));
        probe.src = audioUrl;
      };
      rec.start(200);
      micRecorderRef.current = rec;
      setIsRecordingMic(true);
      setMicRecordSec(0);
      micTimerRef.current = window.setInterval(() => {
        setMicRecordSec((s) => s + 1);
      }, 1000);
    } catch {
      setStudioError("មិនអាចបើកមីក្រូហ្វូនបានទេ — សូមអនុញ្ញាត Microphone Permission ក្នុង Browser!");
    }
  };

  const handleStopMicRecording = () => {
    if (micTimerRef.current) {
      clearInterval(micTimerRef.current);
      micTimerRef.current = null;
    }
    if (micRecorderRef.current && micRecorderRef.current.state !== "inactive") {
      micRecorderRef.current.stop();
    }
    setIsRecordingMic(false);
  };

  // Auto Run Smart Director (Builds Visualizer + Captions + Starts Preview; never injects fake music)
  const handleAutoRunStudio = async () => {
    setStudioError(null);
    const hasVis = timelineClips.some((c) => c.trackId === "visualizer" && !c.muted);
    const hasMusic = timelineClips.some((c) => c.trackId === "music" && !c.muted);
    if (!hasVis) {
      handleAddVisualizerClip("angkor_wat_ring", 0);
    }
    if (!timelineClips.some((c) => c.trackId === "text") && project.scenes.length > 0) {
      handleSyncCaptionsFromStory();
    }
    setCurrentTime(0);
    setIsPlaying(true);
    showNotice(
      hasMusic
        ? "Auto Run បានរៀបចំ Visualizer និងចាប់ផ្តើមចាក់ស្វ័យប្រវត្តិ!"
        : "Auto Run ចាប់ផ្តើម! បើត្រូវការភ្លេង សូម Upload ឯកសារ MP3/WAV ក្នុងផ្ទាំងសំឡេង។"
    );
  };

  const handleDropOnTimelineTrack = (e: React.DragEvent<HTMLDivElement>, targetTrack: TrackId) => {
    e.preventDefault();
    setDragOverTrack(null);
    if (trackStates[targetTrack]?.locked) {
      setStudioError("Track នេះត្រូវបានចាក់សោ! មិនអាចទម្លាក់ Clip ចូលបានទេ។");
      return;
    }

    const rect = e.currentTarget.getBoundingClientRect();
    const rawTime = Math.max(0, (e.clientX - rect.left) / pixelsPerSecond);
    const dropTime = snapEnabled ? Math.round(rawTime * 4) / 4 : Math.round(rawTime * 10) / 10;

    try {
      const jsonStr = e.dataTransfer.getData("application/json");
      if (!jsonStr) return;
      const payload = JSON.parse(jsonStr);

      if (payload.kind === "media") {
        const asset: MediaAsset = payload.asset;
        const resolvedTrack: TrackId =
          targetTrack === "music" && asset.type === "audio"
            ? "music"
            : targetTrack === "sticker" && asset.type === "image"
            ? "sticker"
            : asset.type === "audio"
            ? asset.category === "ambient_music"
              ? "music"
              : "audio"
            : "video";
        const clip: TimelineClip = {
          id: `clip-drop-${Date.now()}`,
          trackId: resolvedTrack,
          name: asset.name,
          startTime: dropTime,
          duration: asset.duration || 4.5,
          color:
            resolvedTrack === "music"
              ? "#4338CA"
              : resolvedTrack === "audio"
              ? "#059669"
              : resolvedTrack === "sticker"
              ? "#D97706"
              : "#0891B2",
          mediaType: asset.type,
          mediaUrl: asset.url,
          x: 0.5,
          y: 0.35,
          scale: resolvedTrack === "sticker" ? 0.9 : 1,
          opacity: 1,
          speed: 1,
          volume: resolvedTrack === "music" ? 0.45 : 1,
          loop: resolvedTrack === "music",
          loopMode: resolvedTrack === "music" ? "clip" : undefined,
          autoDuck: resolvedTrack === "music",
          fadeIn: resolvedTrack === "music" ? 1.0 : undefined,
          fadeOut: resolvedTrack === "music" ? 1.5 : undefined
        };
        updateClipsWithHistory((prev) => [...prev, clip]);
        setSelectedClipId(clip.id);
        showNotice(`បានទម្លាក់ "${asset.name}" នៅ ${dropTime.toFixed(1)}s!`);
      } else if (payload.kind === "visualizer") {
        handleAddVisualizerClip(payload.presetId, dropTime);
      } else if (payload.kind === "sticker") {
        const clip: TimelineClip = {
          id: `clip-sticker-${Date.now()}`,
          trackId: "sticker",
          name: payload.name,
          startTime: dropTime,
          duration: 5,
          color: "#D97706",
          mediaType: "image",
          mediaUrl: payload.imageUrl,
          x: 0.16,
          y: 0.24,
          scale: 0.9,
          opacity: 0.96,
          rotation: 0,
          stickerMotion: "float"
        };
        updateClipsWithHistory((prev) => [...prev, clip]);
        setSelectedClipId(clip.id);
        showNotice(`បានទម្លាក់ Sticker "${payload.name}" នៅ ${dropTime.toFixed(1)}s!`);
      } else if (payload.kind === "text_preset") {
        const preset = TEXT_MOTION_PRESETS.find((p) => p.id === payload.presetId) || TEXT_MOTION_PRESETS[0];
        handleAddTextPresetClip(preset, dropTime);
      } else if (payload.kind === "effect") {
        handleAddOrUpdateFluxFxClip(payload.effectId, dropTime);
      } else if (payload.kind === "voice") {
        setCurrentTime(dropTime);
        handleSynthesizeVoiceToTimeline(payload.charId);
      }
    } catch {
      // ignore invalid drag payload
    }
  };

  const handleRun8KExport = async () => {
    setIsExporting(true);
    setExportProgress(15);
    setExportStatusText("កំពុងកំណត់ Resolution 8K UHD (7680 × 4320)...");

    try {
      const canvas = exportCanvasRef.current || document.createElement("canvas");
      const target8KRes = RESOLUTION_PRESETS[activeResIndex] || RESOLUTION_PRESETS[0];

      setExportProgress(45);
      setExportStatusText("កំពុង Render រូបភាពកម្រិត 8K & Real Image Stickers...");

      const customFilter = {
        ...currentFilter,
        grainIntensity: grainAmount,
        vignette: vignetteAmount
      };

      const stickerFrames = activeStickerClips
        .map((st) => {
          const img = getCachedImage(st.mediaUrl);
          if (!img) return null;
          return {
            image: img,
            x: st.x ?? 0.12,
            y: st.y ?? 0.22,
            scale: st.scale ?? 1,
            opacity: st.opacity ?? 0.95,
            rotation: st.rotation ?? 0,
            stickerMotion: st.stickerMotion || "none",
            elapsedSec: Math.max(0, currentTime - st.startTime),
            clipProgress: Math.max(0, Math.min(1, (currentTime - st.startTime) / Math.max(0.1, st.duration)))
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);

      const textLayers: TextOverlayLayer[] = activeTextClips.map((tc) => ({
        id: tc.id,
        text: tc.text || tc.name,
        x: tc.x ?? 0.5,
        y: tc.y ?? (target8KRes.aspectRatio === "9:16" ? 0.78 : 0.82),
        scale: tc.scale ?? 1,
        opacity: tc.opacity ?? 1,
        rotation: tc.rotation ?? 0,
        fontFamily: tc.fontFamily || "khmer_sans",
        fontSize: tc.fontSize ?? (target8KRes.aspectRatio === "9:16" ? 40 : 42),
        textColor: tc.textColor || "#F8FAFC",
        strokeColor: tc.strokeColor || "rgba(2, 4, 12, 0.95)",
        bgBoxStyle: tc.bgBoxStyle || "none",
        textAlign: tc.textAlign || "center",
        textMotion: tc.textMotion || "fade_pop",
        elapsedSec: Math.max(0, currentTime - tc.startTime),
        clipProgress: Math.max(0, Math.min(1, (currentTime - tc.startTime) / Math.max(0.1, tc.duration)))
      }));

      let mediaForExport: HTMLImageElement | HTMLVideoElement | null = null;
      if (!trackStates.video.hidden && activeVideoClip) {
        if (isActiveVideoRealVideo && previewVideoRef.current && previewVideoRef.current.readyState >= 2) {
          mediaForExport = previewVideoRef.current;
        } else if (activeVideoClip.mediaType === "image" && activeVideoClip.mediaUrl) {
          mediaForExport = getCachedImage(activeVideoClip.mediaUrl) || null;
        }
      }

      const visualizerLayersFor8K: VisualizerOverlayLayer[] = activeVisualizerClips.map((vc) => ({
        id: vc.id,
        presetId: vc.visualizerPresetId || "angkor_wat_ring",
        x: vc.x ?? 0.5,
        y: vc.y ?? (target8KRes.aspectRatio === "9:16" ? 0.52 : 0.5),
        scale: vc.scale ?? 1,
        opacity: vc.opacity ?? 0.94,
        primaryColor: vc.visualizerColor || "#22D3EE",
        secondaryColor: vc.visualizerSecondaryColor || "#E879F9",
        elapsedSec: Math.max(0, currentTime - vc.startTime),
        audioEnergy: 0.9,
        label: vc.name
      }));

      await renderMasterCanvasFrame(
        canvas,
        currentScene,
        brandConfig,
        customFilter,
        target8KRes,
        mediaForExport,
        0.5,
        stickerFrames,
        effectiveEffectId,
        project.eraRealm,
        project.characterBible,
        cinemaFormat,
        textLayers,
        effectiveFxIntensity,
        activeVideoClip
          ? {
              opacity: activeVideoClip.opacity ?? 1,
              scale: activeVideoClip.scale ?? 1,
              rotation: activeVideoClip.rotation ?? 0
            }
          : undefined,
        visualizerLayersFor8K
      );

      setExportProgress(85);
      setExportStatusText("កំពុងរក្សាទុកឯកសារ Ultra HD PNG...");

      const filename = `JK_StudioAi_8K_${Date.now()}.png`;
      await downloadTrue8KPNG(canvas, filename);

      setExportProgress(100);
      setExportStatusText("បានទាញយក File 8K ពិតប្រាកដ ដោយជោគជ័យ!");

      setTimeout(() => {
        setIsExporting(false);
        setIsExportModalOpen(false);
      }, 1200);
    } catch (err: any) {
      console.error(err);
      setStudioError("ការ Export 8K ជួបបញ្ហា: " + (err?.message || "Unknown error"));
      setIsExporting(false);
    }
  };

  const handleExportTimelineVideo = async () => {
    if (!hasPlayableClips || totalDuration <= 0) {
      setStudioError("មិនទាន់មាន Clip លើ Timeline សម្រាប់ Export ជាវីដេអូទេ!");
      return;
    }

    setIsPlaying(false);
    setIsExporting(true);
    setExportProgress(5);
    setExportStatusText("កំពុងរៀបចំ Render Timeline ទាំងមូលជាវីដេអូ HD (.WebM)...");

    const exportWidth = currentRes.aspectRatio === "9:16" ? 720 : 1280;
    const exportHeight = currentRes.aspectRatio === "9:16" ? 1280 : 720;
    const renderRes = {
      ...currentRes,
      width: exportWidth,
      height: exportHeight
    };
    const customFilter = {
      ...currentFilter,
      grainIntensity: grainAmount,
      vignette: vignetteAmount
    };

    const offscreenCanvas = document.createElement("canvas");
    offscreenCanvas.width = exportWidth;
    offscreenCanvas.height = exportHeight;

    const videoElements = new Map<string, HTMLVideoElement>();
    const activeAudioSources: AudioBufferSourceNode[] = [];
    let audioCtx: AudioContext | null = null;
    let audioDest: MediaStreamAudioDestinationNode | null = null;

    try {
      // Preload unique video clip URLs
      const videoUrls = Array.from(
        new Set(
          timelineClips
            .filter((c) => c.trackId === "video" && c.mediaType === "video" && c.mediaUrl && !c.muted)
            .map((c) => c.mediaUrl as string)
        )
      );

      for (const vUrl of videoUrls) {
        const vEl = document.createElement("video");
        vEl.crossOrigin = "anonymous";
        vEl.playsInline = true;
        vEl.muted = true;
        vEl.preload = "auto";
        vEl.src = vUrl;
        await new Promise<void>((resolve) => {
          const done = () => resolve();
          vEl.onloadeddata = done;
          vEl.onerror = done;
          setTimeout(done, 4000);
        });
        videoElements.set(vUrl, vEl);
      }

      // Prepare Web Audio mix for dialogue audio, unmuted video-track audio, and loopable Ambient Music clips
      const playableAudioClips = trackStates.audio.muted
        ? []
        : timelineClips.filter((c) => c.trackId === "audio" && !c.muted && Boolean(c.mediaUrl));
      const playableMusicClips = trackStates.music?.muted
        ? []
        : timelineClips.filter((c) => c.trackId === "music" && !c.muted && Boolean(c.mediaUrl));
      const playableVideoAudioClips = trackStates.video.muted
        ? []
        : timelineClips.filter(
            (c) => c.trackId === "video" && c.mediaType === "video" && !c.muted && Boolean(c.mediaUrl)
          );

      if (
        playableAudioClips.length > 0 ||
        playableMusicClips.length > 0 ||
        playableVideoAudioClips.length > 0
      ) {
        const Ctx = window.AudioContext || (window as any).webkitAudioContext;
        audioCtx = new Ctx();
        audioDest = audioCtx.createMediaStreamDestination();

        const decodedAudioBuffers = new Map<string, AudioBuffer>();
        const allMediaUrls = Array.from(
          new Set(
            [...playableAudioClips, ...playableMusicClips, ...playableVideoAudioClips]
              .map((c) => c.mediaUrl)
              .filter((u): u is string => Boolean(u))
          )
        );
        for (const url of allMediaUrls) {
          try {
            const resp = await fetch(url);
            const arr = await resp.arrayBuffer();
            const decoded = await audioCtx.decodeAudioData(arr);
            decodedAudioBuffers.set(url, decoded);
          } catch {
            // Skip undecodable media audio gracefully (e.g. silent video clip without audio track)
          }
        }

        if (audioCtx.state === "suspended") {
          await audioCtx.resume().catch(() => {});
        }

        const exportBaseEpoch = audioCtx.currentTime + 0.05;

        for (const ac of playableAudioClips) {
          const decoded = ac.mediaUrl ? decodedAudioBuffers.get(ac.mediaUrl) : undefined;
          if (!decoded) continue;
          const srcNode = audioCtx.createBufferSource();
          srcNode.buffer = decoded;
          srcNode.playbackRate.value = ac.speed || 1;
          const gain = audioCtx.createGain();
          gain.gain.value = Math.max(0, Math.min(1, ac.volume ?? 1));
          srcNode.connect(gain);
          gain.connect(audioDest);
          srcNode.start(exportBaseEpoch + ac.startTime, 0, ac.duration);
          activeAudioSources.push(srcNode);
        }

        for (const vc of playableVideoAudioClips) {
          const decoded = vc.mediaUrl ? decodedAudioBuffers.get(vc.mediaUrl) : undefined;
          if (!decoded) continue;
          const srcNode = audioCtx.createBufferSource();
          srcNode.buffer = decoded;
          srcNode.playbackRate.value = vc.speed || 1;
          const gain = audioCtx.createGain();
          gain.gain.value = Math.max(0, Math.min(1, vc.volume ?? 1));
          srcNode.connect(gain);
          gain.connect(audioDest);
          srcNode.start(exportBaseEpoch + vc.startTime, 0, vc.duration);
          activeAudioSources.push(srcNode);
        }

        for (const mc of playableMusicClips) {
          const decoded = mc.mediaUrl ? decodedAudioBuffers.get(mc.mediaUrl) : undefined;
          if (!decoded) continue;
          const srcNode = audioCtx.createBufferSource();
          srcNode.buffer = decoded;
          const shouldLoop = mc.loop !== false && mc.loopMode !== "none";
          srcNode.loop = shouldLoop;
          if (shouldLoop) {
            srcNode.loopStart = 0;
            srcNode.loopEnd = decoded.duration;
          }
          srcNode.playbackRate.value = mc.speed || 1;

          const gain = audioCtx.createGain();
          const baseVol = Math.max(0, Math.min(1, mc.volume ?? 0.45));
          const startAt = exportBaseEpoch + mc.startTime;
          const endAt = startAt + mc.duration;
          const fadeIn = Math.min(mc.duration * 0.45, Math.max(0, mc.fadeIn ?? 1.0));
          const fadeOut = Math.min(mc.duration * 0.45, Math.max(0, mc.fadeOut ?? 1.5));

          gain.gain.setValueAtTime(fadeIn > 0 ? 0.001 : baseVol, startAt);
          if (fadeIn > 0) {
            gain.gain.linearRampToValueAtTime(baseVol, startAt + fadeIn);
          }
          gain.gain.setValueAtTime(baseVol, Math.max(startAt + fadeIn, endAt - fadeOut));
          if (fadeOut > 0) {
            gain.gain.linearRampToValueAtTime(0.001, endAt);
          }

          // Apply auto-ducking envelope across overlapping dialogue clips
          if (mc.autoDuck !== false) {
            for (const ac of playableAudioClips) {
              const overlapStart = Math.max(mc.startTime, ac.startTime);
              const overlapEnd = Math.min(mc.startTime + mc.duration, ac.startTime + ac.duration);
              if (overlapEnd > overlapStart) {
                gain.gain.setValueAtTime(baseVol, exportBaseEpoch + overlapStart);
                gain.gain.linearRampToValueAtTime(baseVol * 0.42, exportBaseEpoch + overlapStart + 0.15);
                gain.gain.setValueAtTime(baseVol * 0.42, Math.max(exportBaseEpoch + overlapStart + 0.15, exportBaseEpoch + overlapEnd - 0.15));
                gain.gain.linearRampToValueAtTime(baseVol, exportBaseEpoch + overlapEnd);
              }
            }
          }

          srcNode.connect(gain);
          gain.connect(audioDest);
          srcNode.start(startAt, 0, mc.duration);
          activeAudioSources.push(srcNode);
        }
      }

      const canvasStream = offscreenCanvas.captureStream(30);
      const combinedTracks = [
        ...canvasStream.getVideoTracks(),
        ...(audioDest ? audioDest.stream.getAudioTracks() : [])
      ];
      const exportStream = new MediaStream(combinedTracks);
      const mimeType = MediaRecorder.isTypeSupported("video/webm;codecs=vp9,opus")
        ? "video/webm;codecs=vp9,opus"
        : "video/webm";
      const recorder = new MediaRecorder(exportStream, {
        mimeType,
        videoBitsPerSecond: 6_500_000
      });

      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };

      const recordingDone = new Promise<Blob>((resolve) => {
        recorder.onstop = () => resolve(new Blob(chunks, { type: "video/webm" }));
      });

      setExportStatusText("កំពុងថត និងផ្គុំ Layer វីដេអូ 30fps (Real-Time Render)...");
      recorder.start(250);

      const startWall = performance.now();
      await new Promise<void>((resolve) => {
        const step = async () => {
          const elapsed = (performance.now() - startWall) / 1000;
          const t = Math.min(totalDuration, elapsed);
          setExportProgress(Math.min(95, Math.round(10 + (t / totalDuration) * 85)));

          const vidClip = !trackStates.video.hidden
            ? timelineClips.find(
                (c) =>
                  c.trackId === "video" &&
                  !c.muted &&
                  t >= c.startTime &&
                  t <= c.startTime + c.duration
              )
            : undefined;

          let mediaEl: HTMLImageElement | HTMLVideoElement | null = null;
          if (vidClip?.mediaType === "video" && vidClip.mediaUrl) {
            const vEl = videoElements.get(vidClip.mediaUrl);
            if (vEl) {
              const targetLocal = Math.max(0, (t - vidClip.startTime) * (vidClip.speed || 1));
              vEl.playbackRate = vidClip.speed || 1;
              if (Math.abs(vEl.currentTime - targetLocal) > 0.35) {
                vEl.currentTime = targetLocal;
              }
              if (vEl.paused) vEl.play().catch(() => {});
              if (vEl.readyState >= 2) mediaEl = vEl;
            }
          } else if (vidClip?.mediaType === "image" && vidClip.mediaUrl) {
            mediaEl = getCachedImage(vidClip.mediaUrl) || null;
          }

          const stickersAtT = !trackStates.sticker.hidden
            ? timelineClips
                .filter(
                  (c) =>
                    c.trackId === "sticker" &&
                    !c.muted &&
                    c.mediaUrl &&
                    t >= c.startTime &&
                    t <= c.startTime + c.duration
                )
                .map((st) => {
                  const img = getCachedImage(st.mediaUrl);
                  if (!img) return null;
                  return {
                    image: img,
                    x: st.x ?? 0.12,
                    y: st.y ?? 0.22,
                    scale: st.scale ?? 1,
                    opacity: st.opacity ?? 0.95,
                    rotation: st.rotation ?? 0,
                    stickerMotion: st.stickerMotion || "none",
                    elapsedSec: Math.max(0, t - st.startTime),
                    clipProgress: Math.max(0, Math.min(1, (t - st.startTime) / Math.max(0.1, st.duration)))
                  };
                })
                .filter((x): x is NonNullable<typeof x> => x !== null)
            : [];

          const textsAtT: TextOverlayLayer[] = !trackStates.text.hidden
            ? timelineClips
                .filter(
                  (c) =>
                    c.trackId === "text" &&
                    !c.muted &&
                    t >= c.startTime &&
                    t <= c.startTime + c.duration
                )
                .map((tc) => ({
                  id: tc.id,
                  text: tc.text || tc.name,
                  x: tc.x ?? 0.5,
                  y: tc.y ?? (renderRes.aspectRatio === "9:16" ? 0.78 : 0.82),
                  scale: tc.scale ?? 1,
                  opacity: tc.opacity ?? 1,
                  rotation: tc.rotation ?? 0,
                  fontFamily: tc.fontFamily || "khmer_sans",
                  fontSize: tc.fontSize ?? 40,
                  textColor: tc.textColor || "#F8FAFC",
                  strokeColor: tc.strokeColor || "rgba(2, 4, 12, 0.95)",
                  bgBoxStyle: tc.bgBoxStyle || "none",
                  textAlign: tc.textAlign || "center",
                  textMotion: tc.textMotion || "fade_pop",
                  elapsedSec: Math.max(0, t - tc.startTime),
                  clipProgress: Math.max(0, Math.min(1, (t - tc.startTime) / Math.max(0.1, tc.duration)))
                }))
            : [];

          const fxAtT = !trackStates.effect.hidden
            ? timelineClips.find(
                (c) =>
                  c.trackId === "effect" &&
                  !c.muted &&
                  t >= c.startTime &&
                  t <= c.startTime + c.duration
              )
            : undefined;

          const scMeta: Scene = {
            id: vidClip?.id || "export-scene",
            characterId: vidClip?.characterId || "sreymom",
            emotion: "អនាគត",
            text: ""
          };

          const visualizersAtT: VisualizerOverlayLayer[] = !trackStates.visualizer?.hidden
            ? timelineClips
                .filter(
                  (c) =>
                    c.trackId === "visualizer" &&
                    !c.muted &&
                    t >= c.startTime &&
                    t <= c.startTime + c.duration
                )
                .map((vc) => ({
                  id: vc.id,
                  presetId: vc.visualizerPresetId || "angkor_wat_ring",
                  x: vc.x ?? 0.5,
                  y: vc.y ?? (renderRes.aspectRatio === "9:16" ? 0.52 : 0.5),
                  scale: vc.scale ?? 1,
                  opacity: vc.opacity ?? 0.94,
                  primaryColor: vc.visualizerColor || "#22D3EE",
                  secondaryColor: vc.visualizerSecondaryColor || "#E879F9",
                  elapsedSec: Math.max(0, t - vc.startTime),
                  audioEnergy: 0.95 + Math.sin(t * 6.5) * 0.25,
                  label: vc.name
                }))
            : [];

          await renderMasterCanvasFrame(
            offscreenCanvas,
            scMeta,
            brandConfig,
            customFilter,
            renderRes,
            mediaEl,
            totalDuration > 0 ? t / totalDuration : 0,
            stickersAtT,
            fxAtT?.effectId && fxAtT.effectId !== "none" ? fxAtT.effectId : undefined,
            project.eraRealm,
            project.characterBible,
            cinemaFormat,
            textsAtT,
            fxAtT?.fxIntensity ?? 1,
            vidClip
              ? {
                  opacity: vidClip.opacity ?? 1,
                  scale: vidClip.scale ?? 1,
                  rotation: vidClip.rotation ?? 0
                }
              : undefined,
            visualizersAtT
          );

          if (elapsed >= totalDuration) {
            resolve();
          } else {
            requestAnimationFrame(() => {
              void step();
            });
          }
        };
        void step();
      });

      recorder.stop();
      const webmBlob = await recordingDone;
      const dlUrl = URL.createObjectURL(webmBlob);
      const a = document.createElement("a");
      a.href = dlUrl;
      a.download = `JK_StudioAi_Timeline_HD_${Date.now()}.webm`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(dlUrl), 3000);

      setExportProgress(100);
      setExportStatusText("បាន Export វីដេអូ Timeline (.WebM) ដោយជោគជ័យ!");
      setTimeout(() => {
        setIsExporting(false);
        setIsExportModalOpen(false);
      }, 1200);
    } catch (err: any) {
      console.error("Timeline video export error:", err);
      setStudioError("ការ Export វីដេអូ Timeline ជួបបញ្ហា: " + (err?.message || "Unknown error"));
      setIsExporting(false);
    } finally {
      videoElements.forEach((v) => v.pause());
      activeAudioSources.forEach((s) => {
        try {
          s.stop();
        } catch {
          // ignore
        }
      });
      if (audioCtx) {
        audioCtx.close().catch(() => {});
      }
    }
  };

  const formatTimecode = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const remainingSec = (sec % 60).toFixed(1);
    return `${mins.toString().padStart(2, "0")}:${remainingSec.padStart(4, "0")}`;
  };

  const liveCssFilter = `${currentFilter.cssFilter} brightness(${brightnessAdj}%) contrast(${contrastAdj}%) saturate(${saturateAdj}%)`;

  return (
    <div className="studio-editor-root studio-shell flex flex-col h-screen w-full select-none overflow-hidden">
      <ToolbarRingTrigger
        visible={autoHideEnabled && !isToolbarVisible}
        onReveal={revealToolbar}
      />

      {/* 1. PRO STUDIO TOP BAR (Brand + Workspaces + Auto Run + Theme + Ring Auto-Hide + Export) */}
      <header
        ref={headerRef}
        {...headerInteractionProps}
        className={`${
          autoHideEnabled ? "fixed top-0 inset-x-0" : "relative shrink-0"
        } h-14 studio-header border-b px-4 flex items-center justify-between z-40 gap-3 backdrop-blur-md transition-all duration-300 ease-out ${
          isToolbarVisible
            ? "translate-y-0 opacity-100"
            : "-translate-y-full opacity-0 pointer-events-none"
        }`}
      >
        {/* Left: Brand Avatar & Editor Title */}
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl border border-cyan-400/60 overflow-hidden bg-[#040814] shadow-[0_0_14px_rgba(34,211,238,0.35)] shrink-0">
            <img
              src={brandConfig.logoUrl || STUDIO_IMAGES.alienBaby}
              alt="J.K StudioAi"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-angkor text-sm text-luminous-cyan truncate">
                {brandConfig.brandName || "J.K StudioAi"}
              </span>
              <span className="px-1.5 py-0.5 rounded text-[9px] font-future font-bold bg-gradient-to-r from-cyan-400 to-amber-400 text-slate-950 shrink-0">
                PRO EDITOR
              </span>
            </div>
            <div className="text-[10px] font-mono text-amber-200 truncate tabular-nums">
              {timelineClips.length} layers · {formatTimecode(totalDuration)}
            </div>
          </div>
        </div>

        {/* Center: Clean 5-Workspace Switcher matching Header.tsx */}
        <nav className="hidden xl:flex items-center gap-1 bg-[#040814] p-1 rounded-xl border border-cyan-400/20">
          <button
            type="button"
            onClick={() => onSwitchTab?.("downloader")}
            className="px-2.5 py-1.5 rounded-lg text-xs font-bold text-slate-300 hover:text-white hover:bg-[#0B152C] flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-orange-400" />
            <span>Downloader</span>
          </button>
          <button
            type="button"
            onClick={() => (onSwitchTab ? onSwitchTab("prompt_video") : onOpenPromptVideo?.())}
            className="px-2.5 py-1.5 rounded-lg text-xs font-bold text-slate-300 hover:text-white hover:bg-[#0B152C] flex items-center gap-1.5 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            <span>វីដេអូ AI</span>
          </button>
          <button
            type="button"
            onClick={() => onSwitchTab?.("cinema_ai")}
            className="px-2.5 py-1.5 rounded-lg text-xs font-bold text-slate-300 hover:text-white hover:bg-[#0B152C] flex items-center gap-1.5 cursor-pointer"
          >
            <Clapperboard className="w-3.5 h-3.5 text-purple-300" />
            <span>ភាពយន្ត AI</span>
          </button>
          <button
            type="button"
            className="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-gradient-to-r from-cyan-400 to-amber-400 text-slate-950 flex items-center gap-1.5 shadow-sm"
          >
            <Film className="w-3.5 h-3.5" />
            <span>កាត់ត Pro</span>
          </button>
          <button
            type="button"
            onClick={() => (onSwitchTab ? onSwitchTab("storyline") : onSwitchToStoryline?.())}
            className="px-2.5 py-1.5 rounded-lg text-xs font-bold text-slate-300 hover:text-white hover:bg-[#0B152C] flex items-center gap-1.5 cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5 text-cyan-300" />
            <span>សាច់រឿង</span>
          </button>
          <button
            type="button"
            onClick={() => onSwitchTab?.("single_voice")}
            className="px-2.5 py-1.5 rounded-lg text-xs font-bold text-slate-300 hover:text-white hover:bg-[#0B152C] flex items-center gap-1.5 cursor-pointer"
          >
            <Volume2 className="w-3.5 h-3.5 text-emerald-300" />
            <span>សំឡេង</span>
          </button>
        </nav>

        {/* Right: Undo/Redo, Auto Run, Theme, Media Upload, Save/Open, Brand, Export */}
        <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none">
          <div className="hidden sm:flex items-center gap-0.5 border-r border-cyan-400/20 pr-1.5">
            <button
              onClick={handleUndo}
              disabled={undoStack.length === 0}
              title="Undo"
              className="p-1.5 rounded-lg hover:bg-cyan-500/15 text-cyan-200 disabled:opacity-30 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={handleRedo}
              disabled={redoStack.length === 0}
              title="Redo"
              className="p-1.5 rounded-lg hover:bg-cyan-500/15 text-cyan-200 disabled:opacity-30 cursor-pointer"
            >
              <RotateCw className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="hidden md:flex items-center">
            <AiEngineSelector
              value={activeAiEngine}
              onChange={handleEngineChange}
              taskHint="story"
              compact
            />
          </div>

          {isOwnerUnlocked && onOpenAgentsChat && (
            <button
              type="button"
              onClick={onOpenAgentsChat}
              title="បើកផ្ទាំងបញ្ជាក្រុមការងារ AI Agents"
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/45 text-xs font-bold text-cyan-100 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Bot className="w-3.5 h-3.5 text-amber-300" />
              <span>Agents</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => void handleAutoRunStudio()}
            title="Auto Run: ភ្លេង Ambient + Neon Visualizer + Captions"
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-gradient-to-r from-indigo-600/80 to-fuchsia-600/80 hover:brightness-110 border border-fuchsia-400/50 text-xs font-bold text-white cursor-pointer whitespace-nowrap shrink-0"
          >
            <Zap className="w-3.5 h-3.5 text-amber-300" />
            <span>Auto Run</span>
          </button>

          <button
            type="button"
            onClick={handleCycleTheme}
            title={`ប្តូរ Theme Style (${activeThemeMeta.khmerName})`}
            className="hidden md:flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl studio-surface-2 hover:border-amber-300 border text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
          >
            <Palette className="w-3.5 h-3.5 text-[var(--studio-accent-gold)]" />
            <span>{activeThemeMeta.shortLabel}</span>
          </button>

          <label className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#0B152C] hover:bg-[#112042] border border-cyan-400/35 text-xs font-semibold text-cyan-100 cursor-pointer whitespace-nowrap shrink-0">
            <Plus className="w-3.5 h-3.5 text-amber-300" />
            <span>Media</span>
            <input type="file" accept="image/*,audio/*,video/*" onChange={(e) => handleUploadMedia(e, false)} className="hidden" />
          </label>

          {onSwitchTab && (
            <button
              type="button"
              onClick={() => onSwitchTab("downloader")}
              className="xl:hidden flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#0B152C] border border-orange-400/40 text-xs font-bold text-orange-200 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>DL</span>
            </button>
          )}

          <label className="hidden 2xl:flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs text-cyan-100 hover:bg-cyan-500/15 cursor-pointer whitespace-nowrap shrink-0">
            <FolderOpen className="w-3.5 h-3.5 text-cyan-300" />
            <span>Open</span>
            <input type="file" accept=".json" onChange={handleOpenProjectFile} className="hidden" />
          </label>
          <button
            onClick={handleSaveProjectJson}
            className="hidden 2xl:flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs text-cyan-100 hover:bg-cyan-500/15 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Save className="w-3.5 h-3.5 text-amber-300" />
            <span>Save</span>
          </button>

          <button
            onClick={onOpenBrandManager}
            title="បើកផ្ទាំងគ្រប់គ្រង Owner (ម៉ាកយីហោ, AI & ការកំណត់ឯកជន)"
            className="p-1.5 rounded-lg hover:bg-cyan-500/15 text-amber-300 cursor-pointer shrink-0"
          >
            <ShieldCheck className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={toggleAutoHide}
            title={
              autoHideEnabled
                ? "Toolbar Auto-Hide Ring កំពុងបើក (ចុចដើម្បីបង្ហាញជាប់)"
                : "Toolbar កំពុងបង្ហាញជាប់ (ចុចដើម្បីបើក Auto-Hide Ring)"
            }
            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 transition-all ${
              autoHideEnabled
                ? "border-cyan-400/60 bg-cyan-500/20 text-[var(--studio-accent-cyan)] shadow-[0_0_12px_var(--studio-cyan-glow)]"
                : "studio-surface-2 hover:border-amber-300/70 text-[var(--studio-accent-gold)]"
            }`}
          >
            {autoHideEnabled ? (
              <Disc className="w-3.5 h-3.5 animate-spin" style={{ animationDuration: "8s" }} />
            ) : (
              <Pin className="w-3.5 h-3.5" />
            )}
            <span className="font-future">{autoHideEnabled ? "Ring" : "Pin"}</span>
          </button>

          <button
            onClick={() => setIsExportModalOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs shadow-md transition-all cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export</span>
          </button>
        </div>
      </header>

      {/* Notice / Error Ribbon */}
      {(studioNotice || studioError) && (
        <div className="px-4 py-2 bg-[#070E20] border-b border-cyan-400/25 flex items-center justify-between text-xs shrink-0">
          {studioError ? (
            <div className="flex items-center justify-between w-full text-rose-200">
              <span>{studioError}</span>
              <button onClick={() => setStudioError(null)} className="font-bold px-2 cursor-pointer">
                ✕
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2 text-cyan-200">
              <Check className="w-3.5 h-3.5 text-emerald-300" />
              <span>{studioNotice}</span>
            </div>
          )}
        </div>
      )}

      {/* 2. MIDDLE STUDIO WORKSPACE */}
      <div className={`flex-1 flex overflow-hidden min-h-0 ${autoHideEnabled ? "pt-9" : ""}`}>
        {/* Left Vertical Rail (All 16 Pro Editor Tools) */}
        <div className="w-16 studio-header border-r flex flex-col items-center py-2 gap-1 shrink-0 z-20 overflow-y-auto scrollbar-none">
          {(
            [
              { id: "media", label: "Media", icon: Film },
              { id: "audio", label: "ភ្លេង/សំឡេង", icon: Music },
              { id: "text", label: "អក្សរ", icon: Type },
              { id: "sticker", label: "Stickers", icon: Star },
              { id: "effect", label: "Effects", icon: Wand2 },
              { id: "visualizer", label: "Visualizer", icon: Disc },
              { id: "trans", label: "Trans", icon: ArrowRightLeft },
              { id: "captions", label: "Captions", icon: FileText },
              { id: "tts", label: "AI TTS", icon: Volume2 },
              { id: "separate", label: "Separate", icon: Scissors },
              { id: "filter", label: "Filters", icon: Sparkles },
              { id: "live_voice", label: "Live Mic", icon: Mic },
              { id: "download", label: "Download", icon: Globe },
              { id: "speed", label: "Speed", icon: Gauge },
              { id: "crop", label: "Crop", icon: Crop },
              { id: "adjust", label: "Adjust", icon: Sliders }
            ] as { id: RailTab; label: string; icon: React.ComponentType<{ className?: string }> }[]
          ).map((item) => {
            const Icon = item.icon;
            const isSelected = activeRail === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveRail(item.id)}
                className={`w-13 py-1.5 rounded-xl flex flex-col items-center justify-center gap-1 transition-all cursor-pointer shrink-0 ${
                  isSelected
                    ? "bg-cyan-500/20 text-[var(--studio-accent-cyan)] border border-cyan-400/60 font-bold shadow-[0_0_12px_var(--studio-cyan-glow)]"
                    : "text-[var(--studio-muted)] hover:text-[var(--studio-text)] hover:bg-cyan-500/10"
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${isSelected ? "text-[var(--studio-accent-gold)]" : "text-[var(--studio-accent-cyan)]"}`} />
                <span className="leading-[1.6] text-[9px] text-center px-0.5 truncate max-w-full">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>

        {/* Left Context Drawer (288px) */}
        <div className="w-72 studio-surface border-r flex flex-col shrink-0 p-3 space-y-3 overflow-y-auto">
          <div className="flex items-center justify-between pb-2 border-b border-cyan-400/20">
            <span className="text-xs font-angkor text-luminous-cyan">
              {activeRail === "media" && "Flux Infinity Video & Media"}
              {activeRail === "audio" && "ភ្លេង Ambient & សំឡេង AI"}
              {activeRail === "text" && "អត្ថបទអង្គរ & Text Motion"}
              {activeRail === "sticker" && "រូបភាពពិត (Stickers)"}
              {activeRail === "effect" && "Alen Future Flux FX"}
              {activeRail === "visualizer" && "Neon Audio Visualizers"}
              {activeRail === "trans" && "Scene Transitions"}
              {activeRail === "captions" && "Auto Captions & Subtitles"}
              {activeRail === "tts" && "AI Text-to-Speech (96k)"}
              {activeRail === "separate" && "ផ្តាច់សំឡេងចេញពី Video"}
              {activeRail === "filter" && "Cinema 8K Filters"}
              {activeRail === "live_voice" && "ថតសំឡេងផ្ទាល់ (Live Voice)"}
              {activeRail === "download" && "វីដេអូពី Downloader"}
              {activeRail === "speed" && "Speed Control"}
              {activeRail === "crop" && "Aspect & Framing"}
              {activeRail === "adjust" && "Color & Brand Settings"}
            </span>
            <label className="p-1.5 rounded-lg bg-[#0B152C] hover:bg-[#132346] text-amber-300 cursor-pointer border border-cyan-400/30">
              <Plus className="w-3.5 h-3.5" />
              <input type="file" accept="image/*,audio/*,video/*" onChange={(e) => handleUploadMedia(e, activeRail === "sticker")} className="hidden" />
            </label>
          </div>

          {activeRail === "media" && (
            <div className="space-y-3">
              {/* Clean Pro NLE Media Bin Actions */}
              <div className="p-3 rounded-xl bg-[#050A17] border border-cyan-400/35 space-y-2">
                <label className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-cyan-400 to-amber-400 hover:brightness-110 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer shadow-md">
                  <Plus className="w-4 h-4" />
                  <span>បញ្ចូល Video, Audio ឬ រូបភាព</span>
                  <input
                    type="file"
                    accept="video/*,audio/*,image/*"
                    onChange={(e) => handleUploadMedia(e, false)}
                    className="hidden"
                  />
                </label>

                <button
                  type="button"
                  onClick={() => (onSwitchTab ? onSwitchTab("prompt_video") : onOpenPromptVideo?.())}
                  className="w-full py-2 px-3 rounded-xl bg-[#0B152C] hover:bg-[#13244A] border border-cyan-400/40 text-xs font-bold text-cyan-100 flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                  <span>បង្កើតវីដេអូ AI តាម Prompt</span>
                </button>

                <button
                  type="button"
                  onClick={handleSyncProjectToTimeline}
                  className="w-full py-1.5 px-3 rounded-lg bg-[#091227] hover:bg-[#112042] border border-cyan-400/25 text-[11px] text-slate-200 font-semibold cursor-pointer"
                >
                  នាំចូលឈុតដែលមានវីដេអូ/សំឡេងពី Story
                </button>
              </div>

              {/* Media Library Filter */}
              <div className="flex items-center gap-1 bg-[#050A17] p-1 rounded-xl border border-cyan-400/25">
                {(["video", "audio", "image"] as MediaFilterType[]).map((tab) => (
                  <button
                    key={tab}
                    onClick={() => setMediaTab(tab)}
                    className={`flex-1 py-1 text-center rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                      mediaTab === tab
                        ? "bg-cyan-400 text-slate-950 font-bold"
                        : "text-slate-200 hover:text-white"
                    }`}
                  >
                    {tab === "video" && "វីដេអូ"}
                    {tab === "audio" && "សំឡេង"}
                    {tab === "image" && "រូបភាព"}
                  </button>
                ))}
              </div>

              {/* Media Assets Grid (Strictly typed: videos only under video tab) */}
              {(() => {
                const filteredAssets = mediaAssets.filter((a) => a.type === mediaTab);
                if (filteredAssets.length === 0) {
                  return (
                    <div className="p-4 rounded-xl bg-[#050A17] border border-dashed border-cyan-400/25 text-center space-y-1.5">
                      <Video className="w-6 h-6 text-slate-500 mx-auto" />
                      <div className="text-xs font-semibold text-slate-300">
                        {mediaTab === "video"
                          ? "មិនទាន់មាន Video Clip ទេ"
                          : mediaTab === "audio"
                          ? "មិនទាន់មាន File សំឡេងទេ"
                          : "មិនទាន់មានរូបភាពទេ"}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        ចុចប៊ូតុងខាងលើដើម្បី Upload ឬ បង្កើតវីដេអូ AI ថ្មី
                      </div>
                    </div>
                  );
                }
                return (
                  <div className="space-y-2">
                    {filteredAssets.map((asset) => (
                      <div
                        key={asset.id}
                        draggable
                        onDragStart={(e) => {
                          e.dataTransfer.setData(
                            "application/json",
                            JSON.stringify({ kind: "media", asset })
                          );
                        }}
                        onClick={() => {
                          const clip: TimelineClip = {
                            id: `clip-asset-${Date.now()}`,
                            trackId: asset.type === "audio" ? "audio" : "video",
                            name: asset.name,
                            startTime: currentTime,
                            duration: asset.duration || 4,
                            color: asset.type === "audio" ? "#059669" : "#0891B2",
                            mediaType: asset.type,
                            mediaUrl: asset.url,
                            scale: 1,
                            opacity: 1,
                            speed: 1,
                            volume: 1
                          };
                          updateClipsWithHistory((prev) => [...prev, clip]);
                          setSelectedClipId(clip.id);
                          showNotice(`បានបន្ថែម "${asset.name}" ចូល Timeline!`);
                        }}
                        className="group p-2 rounded-xl bg-[#091227] hover:bg-[#112042] border border-cyan-400/25 flex items-center gap-2.5 cursor-grab active:cursor-grabbing transition-all"
                      >
                        {asset.thumbnail ? (
                          <img
                            src={asset.thumbnail}
                            alt={asset.name}
                            referrerPolicy="no-referrer"
                            className="w-11 h-11 rounded-lg object-cover border border-cyan-400/40 shrink-0"
                          />
                        ) : (
                          <div className="w-11 h-11 rounded-lg bg-cyan-500/20 border border-cyan-400/40 flex items-center justify-center shrink-0">
                            <Video className="w-5 h-5 text-cyan-300" />
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-semibold text-white truncate">{asset.name}</div>
                          <div className="text-[10px] font-mono text-amber-300">
                            {asset.duration ? `${asset.duration.toFixed(1)}s • ` : ""}ចុច ឬ អូសដាក់ Timeline
                          </div>
                        </div>
                        <button
                          type="button"
                          title="លុបចេញពីបណ្ណាល័យ"
                          onClick={(e) => {
                            e.stopPropagation();
                            setMediaAssets((prev) => prev.filter((m) => m.id !== asset.id));
                          }}
                          className="opacity-0 group-hover:opacity-100 p-1 rounded-md hover:bg-rose-500/25 text-slate-300 hover:text-rose-300 transition-opacity cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                );
              })()}
            </div>
          )}

          {activeRail === "sticker" && (
            <div className="space-y-3">
              <div className="text-xs text-cyan-200 font-khmer">
                ចុច ឬ អូសរូបភាព Sticker ដាក់លើ Track រូបភាព៖
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                {REAL_STICKERS.map((st) => (
                  <button
                    key={st.id}
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData(
                        "application/json",
                        JSON.stringify({ kind: "sticker", name: st.khmerName, imageUrl: st.imageUrl })
                      );
                    }}
                    onClick={() => handleAddRealSticker(st.khmerName, st.imageUrl)}
                    className="p-2 rounded-xl bg-[#050A17] hover:bg-[#0D1A35] border border-cyan-400/30 hover:border-amber-300 text-left space-y-1.5 cursor-grab active:cursor-grabbing transition-all"
                  >
                    <img
                      src={st.imageUrl}
                      alt={st.name}
                      referrerPolicy="no-referrer"
                      className="w-full aspect-square object-cover rounded-lg border border-cyan-400/30"
                    />
                    <div className="text-[11px] font-semibold text-white truncate">{st.khmerName}</div>
                  </button>
                ))}
              </div>
              <label className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-[#0B152C] border border-dashed border-cyan-400/45 text-xs font-semibold text-cyan-100 cursor-pointer">
                <Plus className="w-3.5 h-3.5 text-amber-300" />
                <span>បញ្ចូលរូបភាព Sticker ផ្ទាល់ខ្លួន</span>
                <input type="file" accept="image/*" onChange={(e) => handleUploadMedia(e, true)} className="hidden" />
              </label>
            </div>
          )}

          {activeRail === "text" && (
            <div className="space-y-3">
              <button
                onClick={() => handleAddTextPresetClip(TEXT_MOTION_PRESETS[0])}
                className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-cyan-400 to-amber-400 text-slate-950 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                បន្ថែម Layer អក្សរថ្មីលើ Timeline
              </button>

              <div className="text-[11px] font-semibold text-amber-300">
                គំរូ Layer Text Motion (ចុច ឬ អូសដាក់ Timeline)៖
              </div>

              <div className="space-y-2">
                {TEXT_MOTION_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData(
                        "application/json",
                        JSON.stringify({ kind: "text_preset", presetId: preset.id })
                      );
                    }}
                    onClick={() => handleAddTextPresetClip(preset)}
                    className="w-full p-2.5 rounded-xl bg-[#050A17] hover:bg-[#0D1A35] border border-violet-400/30 hover:border-amber-300 text-left transition-all cursor-grab active:cursor-grabbing"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-white">{preset.khmer}</span>
                      <span className="px-1.5 py-0.5 rounded bg-violet-500/25 text-violet-200 font-mono text-[9px]">
                        {preset.label}
                      </span>
                    </div>
                    <div
                      className="text-[10px] mt-1 truncate font-mono opacity-85"
                      style={{ color: preset.textColor }}
                    >
                      {preset.fontFamily} · {preset.bgBoxStyle}
                    </div>
                  </button>
                ))}
              </div>

              <button
                onClick={onOpenBatchImporter}
                className="w-full py-2.5 px-3 rounded-xl bg-[#091227] border border-cyan-400/35 text-xs font-bold text-amber-200 flex items-center justify-center gap-2 cursor-pointer"
              >
                <BookOpen className="w-4 h-4 text-cyan-300" />
                បញ្ចូលរឿង AI (ម្តងទាំងអស់)
              </button>
            </div>
          )}

          {activeRail === "filter" && (
            <div className="space-y-2">
              {CINEMA_FILTERS.map((f) => (
                <button
                  key={f.id}
                  onClick={() => {
                    setActiveFilterId(f.id);
                    setGrainAmount(f.grainIntensity);
                    setVignetteAmount(f.vignette);
                  }}
                  className={`w-full p-2.5 rounded-xl border text-left text-xs transition-all cursor-pointer ${
                    activeFilterId === f.id
                      ? "bg-cyan-500/20 border-cyan-300 text-white font-bold"
                      : "bg-[#050A17] border-cyan-400/20 text-slate-200 hover:border-cyan-300"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span>{f.khmerName}</span>
                    {activeFilterId === f.id && <Check className="w-3.5 h-3.5 text-amber-300" />}
                  </div>
                  <div className="text-[10px] text-slate-300 font-normal mt-0.5">{f.description}</div>
                </button>
              ))}
            </div>
          )}

          {activeRail === "effect" && (
            <div className="space-y-2">
              <div className="text-[11px] text-cyan-200 font-khmer mb-1">
                ចុច ឬ អូសដាក់លើ Track Flux FX (អាចលុប កាត់ ឬរំកិលបាន)៖
              </div>
              {EFFECT_PRESETS.map((ef) => {
                const isActiveEf = (effectiveEffectId || "none") === ef.id;
                return (
                  <button
                    key={ef.id}
                    draggable={ef.id !== "none"}
                    onDragStart={(e) => {
                      e.dataTransfer.setData(
                        "application/json",
                        JSON.stringify({ kind: "effect", effectId: ef.id })
                      );
                    }}
                    onClick={() => handleAddOrUpdateFluxFxClip(ef.id)}
                    className={`w-full p-2.5 rounded-xl border text-left text-xs transition-all cursor-grab active:cursor-grabbing ${
                      isActiveEf
                        ? "bg-cyan-500/20 border-cyan-300 text-white font-bold"
                        : "bg-[#050A17] border-cyan-400/20 text-slate-200 hover:border-cyan-300"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span>{ef.khmer}</span>
                      {isActiveEf && <Check className="w-3.5 h-3.5 text-amber-300" />}
                    </div>
                    <div className="text-[10px] text-slate-300 font-normal mt-0.5">{ef.desc}</div>
                  </button>
                );
              })}
              <button
                onClick={() => handleClearTrack("effect")}
                className="w-full py-2 px-3 rounded-xl bg-rose-950/50 hover:bg-rose-900/60 border border-rose-400/35 text-rose-200 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer mt-2"
              >
                <Trash2 className="w-3.5 h-3.5" />
                លុប Flux FX ទាំងអស់លើ Timeline
              </button>
            </div>
          )}

          {activeRail === "trans" && (
            <div className="space-y-2">
              {[
                { id: "dissolve", label: "Cross Dissolve (រលូន)" },
                { id: "cyber_flash", label: "Cyber Alen Flash (ពន្លឺកង់ទិច)" },
                { id: "gold_warp", label: "Angkor Gold Warp (ពន្លឺមាស)" },
                { id: "cut", label: "Hard Cut (កាត់ភ្លាម)" }
              ].map((tr) => (
                <button
                  key={tr.id}
                  onClick={() => {
                    if (!selectedClip) {
                      setStudioError("សូមជ្រើសរើស Clip លើ Timeline ជាមុនសិន!");
                      return;
                    }
                    updateClipsWithHistory((prev) =>
                      prev.map((c) =>
                        c.id === selectedClip.id ? { ...c, transition: tr.id as TimelineClip["transition"] } : c
                      )
                    );
                    showNotice(`បានដាក់ Transition "${tr.label}"`);
                  }}
                  className={`w-full p-2.5 rounded-xl border text-left text-xs cursor-pointer ${
                    selectedClip?.transition === tr.id
                      ? "bg-cyan-500/20 border-cyan-300 text-white font-bold"
                      : "bg-[#050A17] border-cyan-400/20 text-slate-200 hover:border-cyan-300"
                  }`}
                >
                  {tr.label}
                </button>
              ))}
            </div>
          )}

          {activeRail === "audio" && (
            <div className="space-y-4">
              {/* Real Uploaded Music & Live Mic Track Studio */}
              <div className="p-3 rounded-xl bg-[#050A17] border border-indigo-400/35 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-indigo-200 flex items-center gap-1.5">
                    <Music className="w-3.5 h-3.5 text-amber-300" />
                    <span>ភ្លេងផ្ទាល់ខ្លួន &amp; ថតសំឡេងពិត</span>
                  </span>
                  <span className="text-[10px] font-mono text-slate-400 tabular-nums">
                    Loop · Auto-Duck
                  </span>
                </div>

                <label className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-cyan-400 to-indigo-400 hover:brightness-110 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer shadow-md">
                  <Plus className="w-3.5 h-3.5 shrink-0" />
                  <span>Upload ភ្លេងពិត (MP3 / WAV / OGG)</span>
                  <input
                    type="file"
                    accept="audio/*"
                    onChange={handleUploadAmbientMusic}
                    className="hidden"
                  />
                </label>

                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      isRecordingMic ? handleStopMicRecording() : void handleStartMicRecording("audio")
                    }
                    className={`py-2 px-2 rounded-xl border text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer ${
                      isRecordingMic && micTargetTrack === "audio"
                        ? "bg-rose-500/30 border-rose-400 text-rose-100 animate-pulse"
                        : "bg-[#0B152C] hover:bg-[#13244A] border-emerald-400/40 text-emerald-200"
                    }`}
                  >
                    <Mic className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {isRecordingMic && micTargetTrack === "audio"
                        ? `ឈប់ (${micRecordSec}s)`
                        : "ថតសំឡេង (Voice)"}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      isRecordingMic ? handleStopMicRecording() : void handleStartMicRecording("music")
                    }
                    className={`py-2 px-2 rounded-xl border text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer ${
                      isRecordingMic && micTargetTrack === "music"
                        ? "bg-rose-500/30 border-rose-400 text-rose-100 animate-pulse"
                        : "bg-[#0B152C] hover:bg-[#13244A] border-indigo-400/40 text-indigo-200"
                    }`}
                  >
                    <Disc className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {isRecordingMic && micTargetTrack === "music"
                        ? `ឈប់ (${micRecordSec}s)`
                        : "ថតភ្លេងផ្ទាល់"}
                    </span>
                  </button>
                </div>

                <p className="text-[10px] text-slate-400 font-khmer leading-relaxed">
                  គ្មានភ្លេងសុប្បនិមិត្តទេ — Upload ឯកសារភ្លេងផ្ទាល់ខ្លួន ឬថតសំឡេង/តន្ត្រីពិតតាមមីក្រូហ្វូនដើម្បីដាក់លើ Timeline។
                </p>
              </div>

              {/* 96kbps Khmer Character Voices */}
              <div className="space-y-2 pt-2 border-t border-cyan-400/20">
                <div className="text-xs font-bold text-amber-300">
                  សំឡេងតួអង្គ 96kbps (ចុច ឬ អូសដាក់ Timeline)៖
                </div>
                {CHARACTERS.map((char) => (
                  <button
                    key={char.id}
                    disabled={audioGenLoading}
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData(
                        "application/json",
                        JSON.stringify({ kind: "voice", charId: char.id })
                      );
                    }}
                    onClick={() => handleSynthesizeVoiceToTimeline(char.id)}
                    className="w-full p-2.5 rounded-xl bg-[#050A17] hover:bg-[#0D1A35] border border-cyan-400/25 flex items-center justify-between text-xs text-left cursor-grab active:cursor-grabbing disabled:opacity-50"
                  >
                    <div className="flex items-center gap-2">
                      <img
                        src={getCharacterPortraitUrl(char.id)}
                        alt={char.khmerName}
                        referrerPolicy="no-referrer"
                        className="w-8 h-8 rounded-lg object-cover border border-cyan-400/40"
                      />
                      <div>
                        <span className="font-bold text-white block">{char.khmerName}</span>
                        <span className="text-[10px] text-cyan-200">{char.role}</span>
                      </div>
                    </div>
                    <Plus className="w-4 h-4 text-amber-300" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {activeRail === "visualizer" && (
            <div className="space-y-3">
              <div className="text-[11px] text-cyan-200">
                ជ្រើសរើស Neon Audio Visualizer (ចុច ឬ អូសដាក់ Track Visualizer)៖
              </div>
              <div className="grid grid-cols-1 gap-2.5">
                {VISUALIZER_PRESETS.map((vp) => (
                  <button
                    key={vp.id}
                    type="button"
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData(
                        "application/json",
                        JSON.stringify({ kind: "visualizer", presetId: vp.id })
                      );
                    }}
                    onClick={() => handleAddVisualizerClip(vp.id)}
                    className="group p-2.5 rounded-xl bg-[#050A17] hover:bg-[#0E1B38] border border-fuchsia-400/30 hover:border-cyan-300 text-left space-y-2 transition-all cursor-grab active:cursor-grabbing"
                  >
                    <div className="h-16 w-full rounded-lg bg-[#02040B] border border-white/10 flex items-center justify-center overflow-hidden relative">
                      <svg viewBox="0 0 180 64" className="w-full h-full">
                        <defs>
                          <linearGradient id={`vis-grad-${vp.id}`} x1="0" y1="0" x2="1" y2="0">
                            <stop offset="0%" stopColor={vp.primaryColor} />
                            <stop offset="100%" stopColor={vp.secondaryColor} />
                          </linearGradient>
                        </defs>
                        {vp.id === "neon_mesh_ring" && (
                          <g fill="none" stroke={`url(#vis-grad-${vp.id})`} strokeWidth="1.8">
                            <circle cx="90" cy="32" r="22" opacity="0.9" />
                            <ellipse cx="90" cy="32" rx="28" ry="16" transform="rotate(24 90 32)" opacity="0.7" />
                            <ellipse cx="90" cy="32" rx="28" ry="16" transform="rotate(-24 90 32)" opacity="0.7" />
                          </g>
                        )}
                        {vp.id === "angkor_wat_ring" && (
                          <g fill="none" stroke={`url(#vis-grad-${vp.id})`} strokeWidth="1.8">
                            <path d="M58 44 L66 26 L72 44 M82 44 L90 12 L98 44 M108 44 L114 26 L122 44" />
                            <path d="M32 52 Q60 36 90 48 T148 48" strokeWidth="2.2" />
                          </g>
                        )}
                        {vp.id === "neon_heritage_wave" && (
                          <path
                            d="M12 36 Q30 14 48 36 T84 36 T120 36 T168 36"
                            fill="none"
                            stroke={`url(#vis-grad-${vp.id})`}
                            strokeWidth="2.6"
                          />
                        )}
                        {vp.id === "pulse_360_circle" && (
                          <g fill="none" stroke={`url(#vis-grad-${vp.id})`} strokeWidth="2">
                            <circle cx="90" cy="32" r="16" />
                            <circle cx="90" cy="32" r="24" strokeDasharray="4 4" />
                          </g>
                        )}
                        {vp.id === "particle_orb" && (
                          <g fill={vp.primaryColor}>
                            <circle cx="90" cy="32" r="5" fill={vp.secondaryColor} />
                            <circle cx="70" cy="24" r="2.2" />
                            <circle cx="110" cy="24" r="2.2" />
                            <circle cx="64" cy="38" r="2" />
                            <circle cx="116" cy="38" r="2" />
                            <circle cx="90" cy="14" r="2.5" />
                            <circle cx="90" cy="50" r="2.5" />
                          </g>
                        )}
                      </svg>
                    </div>
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-xs font-bold text-white">{vp.khmerName}</div>
                        <div className="text-[10px] text-slate-400 font-mono">{vp.code} · {vp.name}</div>
                      </div>
                      <Plus className="w-4 h-4 text-amber-300 shrink-0" />
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {activeRail === "captions" && (
            <div className="space-y-3">
              <div className="p-3 rounded-xl bg-[#050A17] border border-cyan-400/30 space-y-2.5">
                <div className="text-xs font-bold text-white">Auto Captions ពីសាច់រឿង</div>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  បំប្លែងប្រយោគសន្ទនាទាំងអស់ក្នុងសាច់រឿងទៅជា Subtitle មានចលនា Karaoke Glow លើ Track អក្សរ។
                </p>
                <button
                  type="button"
                  onClick={handleSyncCaptionsFromStory}
                  className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-cyan-400 to-amber-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <FileText className="w-4 h-4" />
                  <span>បង្កើត Auto Captions ({project.scenes.length} ឈុត)</span>
                </button>
              </div>
              <button
                type="button"
                onClick={() => handleAddTextPresetClip(TEXT_MOTION_PRESETS[5])}
                className="w-full py-2 px-3 rounded-xl bg-[#091227] hover:bg-[#112042] border border-cyan-400/30 text-xs font-semibold text-cyan-100 cursor-pointer"
              >
                + បន្ថែម Subtitle ទោលត្រង់ Playhead
              </button>
            </div>
          )}

          {activeRail === "tts" && (
            <div className="space-y-3">
              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold text-cyan-200 block">
                  ជ្រើសរើសតួអង្គបញ្ចូលសំឡេង៖
                </label>
                <select
                  value={customTtsCharId}
                  onChange={(e) => setCustomTtsCharId(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-xl bg-[#050A17] border border-cyan-400/35 text-xs text-white outline-none"
                >
                  {CHARACTERS.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.khmerName} ({c.role})
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold text-cyan-200 block">
                  អត្ថបទត្រូវអាន (AI Speech 96kbps)៖
                </label>
                <textarea
                  rows={4}
                  value={customTtsText}
                  onChange={(e) => setCustomTtsText(e.target.value)}
                  placeholder="វាយអត្ថបទភាសាខ្មែរ ឬ អង់គ្លេស..."
                  className="w-full p-2.5 rounded-xl bg-[#050A17] border border-cyan-400/35 text-xs text-white outline-none"
                />
              </div>
              <button
                type="button"
                disabled={audioGenLoading}
                onClick={() => void handleSynthesizeCustomTts()}
                className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Volume2 className="w-4 h-4" />
                <span>{audioGenLoading ? "កំពុងសំយោគសំឡេង..." : "បង្កើតសំឡេង AI ចូល Timeline"}</span>
              </button>
            </div>
          )}

          {activeRail === "separate" && (
            <div className="space-y-3">
              <div className="p-3 rounded-xl bg-[#050A17] border border-cyan-400/30 space-y-2.5">
                <div className="text-xs font-bold text-white">Separate Audio (ផ្តាច់សំឡេងពីវីដេអូ)</div>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  ទាញយក Channel សំឡេងដើមចេញពី Video Clip ទៅដាក់លើ Track សំឡេងដាច់ដោយឡែកជា WAV ដើម្បីកាត់តឬលាយភ្លេងថ្មី។
                </p>
                <button
                  type="button"
                  disabled={audioGenLoading}
                  onClick={() => void handleSeparateVideoAudio()}
                  className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-cyan-400 to-amber-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Scissors className="w-4 h-4" />
                  <span>{audioGenLoading ? "កំពុងផ្តាច់សំឡេង..." : "ផ្តាច់សំឡេងចេញពី Video Clip"}</span>
                </button>
              </div>
            </div>
          )}

          {activeRail === "live_voice" && (
            <div className="space-y-3">
              <div className="p-3.5 rounded-xl bg-[#050A17] border border-rose-400/35 space-y-3 text-center">
                <div className="w-12 h-12 mx-auto rounded-full bg-rose-500/15 border border-rose-400/40 flex items-center justify-center">
                  <Mic className={`w-6 h-6 ${isRecordingMic ? "text-rose-400" : "text-cyan-300"}`} />
                </div>
                <div>
                  <div className="text-xs font-bold text-white">
                    {isRecordingMic ? "កំពុងថតសំឡេងផ្ទាល់..." : "ថតសំឡេងផ្ទាល់ពីមីក្រូហ្វូន"}
                  </div>
                  <div className="text-lg font-mono font-bold text-amber-300 tabular-nums mt-1">
                    {Math.floor(micRecordSec / 60)
                      .toString()
                      .padStart(2, "0")}
                    :{(micRecordSec % 60).toString().padStart(2, "0")}
                  </div>
                </div>
                {isRecordingMic ? (
                  <button
                    type="button"
                    onClick={handleStopMicRecording}
                    className="w-full py-2.5 px-3 rounded-xl bg-rose-500 hover:bg-rose-400 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Square className="w-4 h-4 fill-current" />
                    <span>បញ្ឈប់ &amp; រក្សាទុកចូល Timeline</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void handleStartMicRecording()}
                    className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-rose-500 to-amber-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Mic className="w-4 h-4" />
                    <span>ចាប់ផ្តើមថតសំឡេង (Record)</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {activeRail === "download" && (
            <div className="space-y-3">
              <button
                type="button"
                onClick={() => onSwitchTab?.("downloader")}
                className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-orange-400 to-amber-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Globe className="w-4 h-4" />
                <span>បើកផ្ទាំង Downloader (Hongguo/ReelShort)</span>
              </button>

              {downloadedItems.filter((item) => item.status === "completed" && item.videoUrl).length === 0 ? (
                <div className="p-4 rounded-xl bg-[#050A17] border border-dashed border-cyan-400/25 text-center space-y-1.5">
                  <Download className="w-6 h-6 text-slate-500 mx-auto" />
                  <div className="text-xs font-semibold text-slate-300">
                    មិនទាន់មានវីដេអូពី Downloader ទេ
                  </div>
                  <div className="text-[10px] text-slate-400">
                    ចូលផ្ទាំង Downloader ដើម្បីទាញយករឿងភាគរួចបញ្ជូនមកទីនេះដោយចុចតែម្តង។
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  {downloadedItems
                    .filter((item) => item.status === "completed" && item.videoUrl)
                    .map((item) => (
                      <div
                        key={item.id}
                        className="p-2.5 rounded-xl bg-[#050A17] border border-cyan-400/25 space-y-1.5"
                      >
                        <div className="text-xs font-bold text-white truncate">{item.seriesTitle}</div>
                        <div className="text-[10px] font-mono text-slate-400 tabular-nums">
                          {item.platform} · EP {item.episodeNumber} · {item.quality} · {item.durationSec}s
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            const clip: TimelineClip = {
                              id: `clip-dl-${Date.now()}`,
                              trackId: "video",
                              name: `${item.seriesTitle} EP${item.episodeNumber}`,
                              startTime: currentTime,
                              duration: item.durationSec || 8,
                              color: "#0891B2",
                              mediaType: "video",
                              mediaUrl: item.videoUrl,
                              scale: 1,
                              opacity: 1,
                              speed: 1,
                              volume: 1
                            };
                            updateClipsWithHistory((prev) => [...prev, clip]);
                            setSelectedClipId(clip.id);
                            showNotice(`បានដាក់ "${item.seriesTitle}" EP${item.episodeNumber} ចូល Timeline!`);
                          }}
                          className="w-full py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/35 border border-cyan-400/40 text-[11px] font-bold text-cyan-100 cursor-pointer"
                        >
                          + ដាក់ចូល Video Track
                        </button>
                      </div>
                    ))}
                </div>
              )}
            </div>
          )}

          {activeRail === "speed" && (
            <div className="space-y-3">
              <div className="text-xs text-cyan-200">
                ល្បឿន Clip បច្ចុប្បន្ន:{" "}
                <strong className="font-mono text-amber-300">{selectedClip?.speed || 1}x</strong>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {[0.5, 0.75, 1.0, 1.25, 1.5, 2.0].map((sp) => (
                  <button
                    key={sp}
                    onClick={() => {
                      if (!selectedClip) return;
                      updateClipsWithHistory((prev) =>
                        prev.map((c) => {
                          if (c.id !== selectedClip.id) return c;
                          const prevSp = c.speed || 1;
                          return {
                            ...c,
                            speed: sp,
                            duration: Math.max(1, Number(((c.duration * prevSp) / sp).toFixed(2)))
                          };
                        })
                      );
                    }}
                    className={`py-2 rounded-lg font-mono text-xs font-bold border cursor-pointer ${
                      (selectedClip?.speed || 1) === sp
                        ? "bg-cyan-400 text-slate-950 border-cyan-300"
                        : "bg-[#050A17] text-white border-cyan-400/25"
                    }`}
                  >
                    {sp}x
                  </button>
                ))}
              </div>
            </div>
          )}

          {activeRail === "crop" && (
            <div className="space-y-3">
              <div className="space-y-1.5">
                <div className="text-[11px] font-bold text-cyan-200">ស៊ុមភាពយន្ត (Cinema Format)</div>
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { id: "widescreen_169" as CinemaFormat, label: "16:9 Full" },
                    { id: "anamorphic_239" as CinemaFormat, label: "2.39:1 Film" },
                    { id: "vertical_916" as CinemaFormat, label: "9:16 Reels" }
                  ].map((fmt) => (
                    <button
                      key={fmt.id}
                      type="button"
                      onClick={() => {
                        setCinemaFormat(fmt.id);
                        if (fmt.id === "vertical_916") {
                          const vIdx = RESOLUTION_PRESETS.findIndex((r) => r.aspectRatio === "9:16");
                          if (vIdx >= 0) setActiveResIndex(vIdx);
                        }
                        showNotice(`បានកំណត់ស៊ុមភាពយន្ត ${fmt.label}`);
                      }}
                      className={`py-1.5 px-2 rounded-lg border text-[10px] font-bold cursor-pointer ${
                        cinemaFormat === fmt.id
                          ? "bg-amber-400 text-slate-950 border-amber-300"
                          : "bg-[#050A17] border-cyan-400/25 text-slate-200"
                      }`}
                    >
                      {fmt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2 pt-2 border-t border-cyan-400/20">
                <div className="text-[11px] font-bold text-cyan-200">គុណភាពបង្ហាញ (Resolution)</div>
                {RESOLUTION_PRESETS.map((res, idx) => (
                  <button
                    key={res.id}
                    onClick={() => setActiveResIndex(idx)}
                    className={`w-full p-2.5 rounded-xl border text-left text-xs cursor-pointer ${
                      activeResIndex === idx
                        ? "bg-cyan-500/20 border-cyan-300 text-white font-bold"
                        : "bg-[#050A17] border-cyan-400/20 text-slate-200"
                    }`}
                  >
                    <div>{res.name}</div>
                    <div className="text-[10px] font-mono text-amber-300">
                      {res.width}×{res.height} ({res.aspectRatio})
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {activeRail === "adjust" && (
            <div className="space-y-3 text-xs">
              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-slate-200">ពន្លឺ (Brightness):</span>
                  <span className="font-mono text-amber-300">{brightnessAdj}%</span>
                </div>
                <input
                  type="range"
                  min="60"
                  max="150"
                  value={brightnessAdj}
                  onChange={(e) => setBrightnessAdj(Number(e.target.value))}
                  className="w-full accent-cyan-400 cursor-pointer"
                />
              </div>
              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-slate-200">កម្រិតដិត (Contrast):</span>
                  <span className="font-mono text-amber-300">{contrastAdj}%</span>
                </div>
                <input
                  type="range"
                  min="70"
                  max="160"
                  value={contrastAdj}
                  onChange={(e) => setContrastAdj(Number(e.target.value))}
                  className="w-full accent-cyan-400 cursor-pointer"
                />
              </div>
              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-slate-200">ពណ៌ស្រស់ (Saturation):</span>
                  <span className="font-mono text-amber-300">{saturateAdj}%</span>
                </div>
                <input
                  type="range"
                  min="50"
                  max="200"
                  value={saturateAdj}
                  onChange={(e) => setSaturateAdj(Number(e.target.value))}
                  className="w-full accent-cyan-400 cursor-pointer"
                />
              </div>
              <button
                onClick={onOpenBrandManager}
                className="w-full py-2 px-3 rounded-xl bg-cyan-500/20 border border-cyan-400/50 text-cyan-100 font-bold cursor-pointer"
              >
                គ្រប់គ្រង Logo &amp; Brand Name
              </button>
            </div>
          )}
        </div>

        {/* Center Main Video Monitor Area */}
        <div className="flex-1 flex flex-col studio-shell overflow-hidden">
          <div className="flex-1 relative flex items-center justify-center p-4 min-h-0">
            <div
              className={`studio-media-stage relative w-full ${
                currentRes.aspectRatio === "9:16" ? "max-w-[340px] aspect-[9/16]" : "max-w-4xl aspect-video"
              } bg-black rounded-xl overflow-hidden border border-cyan-400/35 shadow-[0_0_32px_rgba(6,182,212,0.18)] flex items-center justify-center`}
            >
              {/* Underlying HTML5 <video> element fed by real Flux Infinity synthesized/uploaded video */}
              <video
                ref={previewVideoRef}
                playsInline
                onLoadedData={() => setCanvasRefreshTick((t) => t + 1)}
                onSeeked={() => setCanvasRefreshTick((t) => t + 1)}
                className="hidden"
              />

              {/* Composited Monitor Canvas showing live video, interactive Text/Sticker layers, FX, and watermark */}
              <canvas
                ref={previewCanvasRef}
                onMouseDown={(e) => {
                  const canvas = previewCanvasRef.current;
                  if (!canvas) return;
                  const rect = canvas.getBoundingClientRect();
                  const nx = (e.clientX - rect.left) / Math.max(1, rect.width);
                  const ny = (e.clientY - rect.top) / Math.max(1, rect.height);
                  const layers = [...activeVisualizerClips, ...activeStickerClips, ...activeTextClips];
                  if (layers.length === 0) return;

                  let best: TimelineClip | null = null;
                  let bestDist = 0.28;
                  for (const lay of layers) {
                    if (trackStates[lay.trackId]?.locked) continue;
                    const lx = lay.x ?? 0.5;
                    const ly = lay.y ?? (lay.trackId === "text" ? 0.82 : lay.trackId === "visualizer" ? 0.5 : 0.24);
                    const dist = Math.hypot(nx - lx, ny - ly);
                    if (dist < bestDist) {
                      bestDist = dist;
                      best = lay;
                    }
                  }
                  if (
                    !best &&
                    selectedClip &&
                    (selectedClip.trackId === "text" ||
                      selectedClip.trackId === "sticker" ||
                      selectedClip.trackId === "visualizer")
                  ) {
                    best = selectedClip;
                  }
                  if (best) {
                    setSelectedClipId(best.id);
                    canvasLayerDragRef.current = {
                      clipId: best.id,
                      startX: e.clientX,
                      startY: e.clientY,
                      origX: best.x ?? 0.5,
                      origY: best.y ?? (best.trackId === "text" ? 0.82 : best.trackId === "visualizer" ? 0.5 : 0.24),
                      historySaved: false
                    };
                  }
                }}
                className="w-full h-full object-contain cursor-move"
                style={{ filter: liveCssFilter }}
              />

              <button
                onClick={() => setActiveResIndex((prev) => (prev + 1) % RESOLUTION_PRESETS.length)}
                className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-[#050A17]/85 backdrop-blur-md text-[11px] font-mono text-cyan-200 border border-cyan-400/40 hover:border-amber-300 cursor-pointer z-10"
              >
                {currentRes.name} • {currentRes.aspectRatio}
              </button>

              {!hasPlayableClips && (
                <div className="absolute inset-0 bg-black/85 flex flex-col items-center justify-center p-6 text-center space-y-4 z-10">
                  <div className="w-14 h-14 rounded-2xl bg-[#0B152C] border border-cyan-400/35 flex items-center justify-center text-cyan-300">
                    <Film className="w-7 h-7" />
                  </div>
                  <div className="space-y-1 max-w-sm">
                    <h4 className="text-sm font-bold text-white">
                      មិនទាន់មាន Video Clip លើ Timeline ទេ
                    </h4>
                    <p className="text-xs text-slate-400">
                      Timeline នៅទទេរ — សូមបញ្ចូលវីដេអូ ឬ សំឡេងពីម៉ាស៊ីន ឬ បង្កើតវីដេអូ AI ជាមុនសិនទើបអាចចាក់បាន។
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2.5">
                    <label className="px-4 py-2 rounded-xl bg-[#0B152C] hover:bg-[#13244A] border border-cyan-400/45 text-xs font-bold text-cyan-100 flex items-center gap-1.5 cursor-pointer">
                      <Plus className="w-3.5 h-3.5 text-amber-300" />
                      <span>Upload Video / Media</span>
                      <input
                        type="file"
                        accept="video/*,audio/*,image/*"
                        onChange={(e) => handleUploadMedia(e, false)}
                        className="hidden"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => (onSwitchTab ? onSwitchTab("prompt_video") : onOpenPromptVideo?.())}
                      className="px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-400 to-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-md"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>បង្កើតវីដេអូ AI តាម Prompt</span>
                    </button>
                  </div>
                </div>
              )}

              {hasPlayableClips && !hasAnyVisualClip && (
                <div className="absolute inset-0 pointer-events-none flex items-center justify-center z-10">
                  <div className="px-3.5 py-2 rounded-xl bg-[#050A17]/80 border border-emerald-400/35 text-xs text-emerald-200 flex items-center gap-2">
                    <Volume2 className="w-4 h-4" />
                    <span>កំពុងចាក់ Track សំឡេង (គ្មាន Video Layer)</span>
                  </div>
                </div>
              )}

              {hasPlayableClips &&
                hasAnyVisualClip &&
                !activeVideoClip &&
                activeTextClips.length === 0 &&
                activeStickerClips.length === 0 &&
                activeVisualizerClips.length === 0 && (
                  <div className="absolute bottom-3 right-3 px-2.5 py-1 rounded-lg bg-[#050A17]/85 border border-slate-700 text-[10px] text-slate-300 pointer-events-none z-10">
                    ចន្លោះទំនេរ (Empty Gap)
                  </div>
                )}

              {(selectedClip?.trackId === "text" ||
                selectedClip?.trackId === "sticker" ||
                selectedClip?.trackId === "visualizer") && (
                <div className="absolute bottom-3 left-3 px-2.5 py-1 rounded-lg bg-[#050A17]/80 backdrop-blur-md text-[10px] text-amber-200 border border-amber-400/40 flex items-center gap-1 pointer-events-none z-10">
                  <Move className="w-3 h-3 text-cyan-300" />
                  <span>អូសលើអេក្រង់ដើម្បីរំកិល Layer</span>
                </div>
              )}

              {isActiveVideoRealVideo && (
                <div className="absolute top-3 right-3 px-2.5 py-1 rounded-lg bg-cyan-400/90 text-slate-950 font-future text-[10px] font-extrabold z-10">
                  VIDEO ACTIVE
                </div>
              )}
            </div>
          </div>

          <canvas ref={exportCanvasRef} className="hidden" />

          {/* Transport Bar */}
          <div className="h-12 bg-[#070D1D] border-t border-cyan-400/20 px-4 flex items-center justify-between z-20 shrink-0">
            <div className="font-mono text-xs font-bold text-cyan-300 w-36 tabular-nums">
              {formatTimecode(currentTime)} / {formatTimecode(totalDuration)}
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setCurrentTime(0)}
                disabled={!hasPlayableClips}
                className="p-1.5 rounded hover:bg-cyan-500/15 text-slate-200 hover:text-white disabled:opacity-30 cursor-pointer"
              >
                <SkipBack className="w-4 h-4" />
              </button>
              <button
                onClick={() => setCurrentTime((prev) => Math.max(0, prev - 1))}
                disabled={!hasPlayableClips}
                className="p-1.5 rounded hover:bg-cyan-500/15 text-slate-200 hover:text-white disabled:opacity-30 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>

              <button
                onClick={() => {
                  if (!hasPlayableClips) {
                    setStudioError("មិនទាន់មាន Video ឬ Audio Clip លើ Timeline ទេ — មិនអាចចាក់បានឡើយ!");
                    return;
                  }
                  setIsPlaying(!isPlaying);
                }}
                disabled={!hasPlayableClips}
                title={hasPlayableClips ? "Play / Pause (Space)" : "សូមបញ្ចូល Clip លើ Timeline ជាមុនសិន"}
                className="w-9 h-9 rounded-xl bg-gradient-to-r from-cyan-400 to-amber-400 text-slate-950 flex items-center justify-center font-bold shadow-[0_0_16px_rgba(34,211,238,0.4)] cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed disabled:shadow-none"
              >
                {isPlaying ? <Pause className="w-4 h-4 fill-slate-950" /> : <Play className="w-4 h-4 fill-slate-950 ml-0.5" />}
              </button>

              <button
                onClick={() => setCurrentTime((prev) => Math.min(totalDuration, prev + 1))}
                disabled={!hasPlayableClips}
                className="p-1.5 rounded hover:bg-cyan-500/15 text-slate-200 hover:text-white disabled:opacity-30 cursor-pointer"
              >
                <RotateCw className="w-4 h-4" />
              </button>
              <button
                onClick={() => setCurrentTime(totalDuration)}
                disabled={!hasPlayableClips}
                className="p-1.5 rounded hover:bg-cyan-500/15 text-slate-200 hover:text-white disabled:opacity-30 cursor-pointer"
              >
                <SkipForward className="w-4 h-4" />
              </button>

              <div className="w-40 sm:w-64 mx-2">
                <input
                  type="range"
                  min="0"
                  max={Math.max(0.1, totalDuration)}
                  step="0.05"
                  value={Math.min(currentTime, Math.max(0.1, totalDuration))}
                  disabled={!hasPlayableClips}
                  onChange={(e) => setCurrentTime(parseFloat(e.target.value))}
                  className="w-full accent-cyan-400 cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                />
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                onClick={handleSplitClip}
                title="Split Clip"
                className="p-1.5 rounded hover:bg-cyan-500/15 text-slate-200 hover:text-amber-300 cursor-pointer"
              >
                <Scissors className="w-4 h-4" />
              </button>
              <button
                onClick={handleDuplicateClip}
                title="Duplicate Clip"
                className="p-1.5 rounded hover:bg-cyan-500/15 text-slate-200 hover:text-amber-300 cursor-pointer"
              >
                <Copy className="w-4 h-4" />
              </button>
              <button
                onClick={() => handleDeleteClip()}
                disabled={!selectedClipId}
                title="Delete Clip (Delete/Backspace)"
                className="p-1.5 rounded hover:bg-rose-500/20 text-slate-200 hover:text-rose-300 disabled:opacity-30 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
              <button
                onClick={() => previewCanvasRef.current?.requestFullscreen?.()}
                title="Fullscreen"
                className="p-1.5 rounded hover:bg-cyan-500/15 text-slate-200 hover:text-white cursor-pointer"
              >
                <Maximize className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Right Properties & CapCut Layer Design Inspector */}
        <div className="w-72 studio-header border-l flex flex-col p-3.5 space-y-3.5 shrink-0 overflow-y-auto">
          <div className="flex items-center justify-between pb-2 border-b border-cyan-400/20">
            <div className="flex items-center gap-2 text-xs font-angkor text-luminous-cyan">
              <Sliders className="w-4 h-4 text-amber-300" />
              <span>រចនា Layer &amp; Properties</span>
            </div>
            {selectedClip && (
              <span className="px-1.5 py-0.5 rounded bg-cyan-500/20 text-[9px] font-mono uppercase text-cyan-200 border border-cyan-400/30">
                {selectedClip.trackId}
              </span>
            )}
          </div>

          {selectedClip ? (
            <div className="space-y-3.5">
              {/* Quick Clip Actions Bar */}
              <div className="grid grid-cols-4 gap-1.5">
                <button
                  onClick={handleSplitClip}
                  title="កាត់ត្រង់ Playhead"
                  className="py-1.5 rounded-lg bg-[#050A17] hover:bg-cyan-500/20 border border-cyan-400/25 text-[10px] text-cyan-100 flex flex-col items-center gap-0.5 cursor-pointer"
                >
                  <Scissors className="w-3.5 h-3.5 text-amber-300" />
                  <span>កាត់</span>
                </button>
                <button
                  onClick={handleDuplicateClip}
                  title="ចម្លង Clip"
                  className="py-1.5 rounded-lg bg-[#050A17] hover:bg-cyan-500/20 border border-cyan-400/25 text-[10px] text-cyan-100 flex flex-col items-center gap-0.5 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5 text-cyan-300" />
                  <span>ចម្លង</span>
                </button>
                <button
                  onClick={() => {
                    updateClipsWithHistory((prev) =>
                      prev.map((c) => (c.id === selectedClip.id ? { ...c, muted: !c.muted } : c))
                    );
                  }}
                  title={selectedClip.muted ? "បើកវិញ" : "បិទ/លាក់"}
                  className={`py-1.5 rounded-lg border text-[10px] flex flex-col items-center gap-0.5 cursor-pointer ${
                    selectedClip.muted
                      ? "bg-amber-500/20 border-amber-400 text-amber-200"
                      : "bg-[#050A17] hover:bg-cyan-500/20 border-cyan-400/25 text-cyan-100"
                  }`}
                >
                  {selectedClip.muted ? <VolumeX className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  <span>{selectedClip.muted ? "បានបិទ" : "បង្ហាញ"}</span>
                </button>
                <button
                  onClick={() => handleDeleteClip(selectedClip.id)}
                  title="លុប Clip នេះ"
                  className="py-1.5 rounded-lg bg-rose-950/60 hover:bg-rose-800/70 border border-rose-400/40 text-[10px] text-rose-200 font-bold flex flex-col items-center gap-0.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>លុប</span>
                </button>
              </div>

              <div>
                <label className="block text-[11px] text-cyan-200 mb-1">ឈ្មោះ Clip</label>
                <input
                  type="text"
                  value={selectedClip.name}
                  onChange={(e) => {
                    const val = e.target.value;
                    setTimelineClips((prev) =>
                      prev.map((c) => (c.id === selectedClip.id ? { ...c, name: val } : c))
                    );
                  }}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#050A17] border border-cyan-400/30 text-xs text-white outline-none"
                />
              </div>

              {/* TEXT LAYER & TEXT MOTION DESIGNER */}
              {selectedClip.trackId === "text" && (
                <div className="space-y-3 pt-2 border-t border-cyan-400/20">
                  <div>
                    <label className="block text-[11px] text-cyan-200 mb-1">អត្ថបទ Layer</label>
                    <textarea
                      value={selectedClip.text || ""}
                      onChange={(e) => {
                        const val = e.target.value;
                        setTimelineClips((prev) =>
                          prev.map((c) => (c.id === selectedClip.id ? { ...c, text: val } : c))
                        );
                      }}
                      placeholder="វាយអត្ថបទ Layer នៅទីនេះ..."
                      rows={2}
                      className="w-full p-2 rounded-lg bg-[#050A17] border border-cyan-400/30 text-xs text-white outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] text-amber-300 font-semibold mb-1">
                      ចលនាអក្សរ (Text Motion):
                    </label>
                    <select
                      value={selectedClip.textMotion || "fade_pop"}
                      onChange={(e) => {
                        const val = e.target.value as TextMotionPreset;
                        updateClipsWithHistory((prev) =>
                          prev.map((c) => (c.id === selectedClip.id ? { ...c, textMotion: val } : c))
                        );
                      }}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-[#050A17] border border-violet-400/45 text-xs text-white outline-none"
                    >
                      <option value="none">គ្មានចលនា (Static)</option>
                      <option value="fade_pop">Fade Pop (លោតបង្ហាញរលូន)</option>
                      <option value="slide_up">Slide Up (រំកិលឡើងលើ)</option>
                      <option value="typewriter">Typewriter (វាយម្តងមួយតួ)</option>
                      <option value="neon_pulse">Neon Pulse (ភ្លើងអ៊ីយូតាលោត)</option>
                      <option value="zoom_bounce">Zoom Bounce (ពង្រីកលោត)</option>
                      <option value="karaoke_glow">Karaoke Glow (រត់ពណ៌ចង្វាក់)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] text-cyan-200 mb-1">ពុម្ពអក្សរ (Font):</label>
                    <div className="grid grid-cols-3 gap-1">
                      {(
                        [
                          { id: "angkor", label: "អក្សរអង្គរ" },
                          { id: "khmer_sans", label: "អក្សរមូល" },
                          { id: "orbitron", label: "អក្សរក្បាច់" }
                        ] as { id: TextFontFamily; label: string }[]
                      ).map((fn) => (
                        <button
                          key={fn.id}
                          onClick={() =>
                            updateClipsWithHistory((prev) =>
                              prev.map((c) => (c.id === selectedClip.id ? { ...c, fontFamily: fn.id } : c))
                            )
                          }
                          className={`py-1 px-1.5 rounded-lg text-[10px] border cursor-pointer ${
                            (selectedClip.fontFamily || "khmer_sans") === fn.id
                              ? "bg-violet-500/30 border-amber-300 text-white font-bold"
                              : "bg-[#050A17] border-cyan-400/20 text-slate-300"
                          }`}
                        >
                          {fn.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-[11px] text-slate-200 mb-1">
                      <span>ទំហំអក្សរ (Font Size):</span>
                      <span className="font-mono text-amber-300">{selectedClip.fontSize ?? 42}px</span>
                    </div>
                    <input
                      type="range"
                      min="22"
                      max="86"
                      step="2"
                      value={selectedClip.fontSize ?? 42}
                      onChange={(e) => {
                        const val = parseInt(e.target.value, 10);
                        setTimelineClips((prev) =>
                          prev.map((c) => (c.id === selectedClip.id ? { ...c, fontSize: val } : c))
                        );
                      }}
                      className="w-full accent-violet-400 cursor-pointer"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] text-cyan-200 mb-1">ពណ៌អក្សរ &amp; ប្រអប់ផ្ទៃ៖</label>
                    <div className="flex items-center gap-1.5 mb-2">
                      {["#FFFFFF", "#FDE047", "#22D3EE", "#F472B6", "#34D399", "#FB923C"].map((hex) => (
                        <button
                          key={hex}
                          onClick={() =>
                            updateClipsWithHistory((prev) =>
                              prev.map((c) => (c.id === selectedClip.id ? { ...c, textColor: hex } : c))
                            )
                          }
                          className={`w-6 h-6 rounded-full border-2 cursor-pointer ${
                            (selectedClip.textColor || "#F8FAFC").toUpperCase() === hex
                              ? "border-white scale-110"
                              : "border-slate-700"
                          }`}
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                    <div className="grid grid-cols-2 gap-1">
                      {(
                        [
                          { id: "none", label: "គ្មានផ្ទៃ" },
                          { id: "pill_dark", label: "ប្រអប់ខ្មៅ" },
                          { id: "neon_glass", label: "កញ្ចក់ Neon" },
                          { id: "gold_banner", label: "បដាមាស" }
                        ] as { id: TextBgBoxStyle; label: string }[]
                      ).map((bx) => (
                        <button
                          key={bx.id}
                          onClick={() =>
                            updateClipsWithHistory((prev) =>
                              prev.map((c) => (c.id === selectedClip.id ? { ...c, bgBoxStyle: bx.id } : c))
                            )
                          }
                          className={`py-1 px-1.5 rounded-lg text-[10px] border cursor-pointer ${
                            (selectedClip.bgBoxStyle || "none") === bx.id
                              ? "bg-cyan-500/25 border-cyan-300 text-white font-bold"
                              : "bg-[#050A17] border-cyan-400/20 text-slate-300"
                          }`}
                        >
                          {bx.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* STICKER MOTION */}
              {selectedClip.trackId === "sticker" && (
                <div className="space-y-2 pt-2 border-t border-cyan-400/20">
                  <label className="block text-[11px] text-amber-300 font-semibold">
                    ចលនារូបភាព (Sticker Motion):
                  </label>
                  <div className="grid grid-cols-2 gap-1">
                    {(
                      [
                        { id: "none", label: "ធម្មតា" },
                        { id: "float", label: "អណ្តែតរលូន" },
                        { id: "pulse", label: "លោតចង្វាក់" },
                        { id: "spin_slow", label: "វិលយឺតៗ" }
                      ] as { id: StickerMotionPreset; label: string }[]
                    ).map((sm) => (
                      <button
                        key={sm.id}
                        onClick={() =>
                          updateClipsWithHistory((prev) =>
                            prev.map((c) => (c.id === selectedClip.id ? { ...c, stickerMotion: sm.id } : c))
                          )
                        }
                        className={`py-1 px-2 rounded-lg text-[10px] border cursor-pointer ${
                          (selectedClip.stickerMotion || "none") === sm.id
                            ? "bg-amber-500/25 border-amber-300 text-white font-bold"
                            : "bg-[#050A17] border-cyan-400/20 text-slate-300"
                        }`}
                      >
                        {sm.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* FLUX FX INSPECTOR */}
              {selectedClip.trackId === "effect" && (
                <div className="space-y-2.5 pt-2 border-t border-cyan-400/20">
                  <div>
                    <label className="block text-[11px] text-cyan-200 mb-1">ប្រភេទ Flux FX:</label>
                    <select
                      value={selectedClip.effectId || "angkor_aura"}
                      onChange={(e) => {
                        const eid = e.target.value;
                        const preset = EFFECT_PRESETS.find((x) => x.id === eid);
                        updateClipsWithHistory((prev) =>
                          prev.map((c) =>
                            c.id === selectedClip.id
                              ? { ...c, effectId: eid, name: preset?.khmer || c.name }
                              : c
                          )
                        );
                      }}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-[#050A17] border border-cyan-400/35 text-xs text-white outline-none"
                    >
                      {EFFECT_PRESETS.filter((ef) => ef.id !== "none").map((ef) => (
                        <option key={ef.id} value={ef.id}>
                          {ef.khmer}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <div className="flex justify-between text-[11px] text-slate-200 mb-1">
                      <span>កម្លាំងពន្លឺ FX Intensity:</span>
                      <span className="font-mono text-amber-300">
                        {Math.round((selectedClip.fxIntensity ?? 1) * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0.2"
                      max="1.5"
                      step="0.05"
                      value={selectedClip.fxIntensity ?? 1}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value);
                        setTimelineClips((prev) =>
                          prev.map((c) => (c.id === selectedClip.id ? { ...c, fxIntensity: val } : c))
                        );
                      }}
                      className="w-full accent-sky-400 cursor-pointer"
                    />
                  </div>
                </div>
              )}

              {/* AMBIENT MUSIC CONTROLS (VOLUME, LOOPING, FADE IN/OUT, AUTO-DUCK) */}
              {selectedClip.trackId === "music" && (
                <div className="space-y-3 pt-2 border-t border-indigo-400/25">
                  <div>
                    <div className="flex justify-between text-[11px] text-slate-200 mb-1">
                      <span>កម្រិតសំឡេងភ្លេង (Volume):</span>
                      <span className="font-mono text-amber-300 tabular-nums">
                        {selectedClip.muted ? "Muted" : `${Math.round((selectedClip.volume ?? 0.45) * 100)}%`}
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="1"
                      step="0.05"
                      value={selectedClip.volume ?? 0.45}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value);
                        setTimelineClips((prev) =>
                          prev.map((c) => (c.id === selectedClip.id ? { ...c, volume: val, muted: val === 0 } : c))
                        );
                      }}
                      className="w-full accent-indigo-400 cursor-pointer"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] text-indigo-200 font-semibold mb-1">
                      ការចាក់សារឡើងវិញ (Loop Behavior):
                    </label>
                    <select
                      value={selectedClip.loopMode || (selectedClip.loop === false ? "none" : "fill_timeline")}
                      onChange={(e) => {
                        const mode = e.target.value as AmbientLoopMode;
                        updateClipsWithHistory((prev) =>
                          prev.map((c) => {
                            if (c.id !== selectedClip.id) return c;
                            const nextDur =
                              mode === "fill_timeline"
                                ? Math.max(c.duration, Number(totalDuration.toFixed(2)))
                                : c.duration;
                            return { ...c, loopMode: mode, loop: mode !== "none", duration: nextDur };
                          })
                        );
                      }}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-[#050A17] border border-indigo-400/40 text-xs text-white outline-none"
                    >
                      <option value="fill_timeline">ចាក់រហូតពេញ Timeline (Fill Timeline)</option>
                      <option value="clip">ចាក់សារឡើងវិញក្នុង Clip (Loop Clip)</option>
                      <option value="none">ចាក់តែម្តង (Play Once)</option>
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <div className="flex justify-between text-[10px] text-slate-300 mb-1">
                        <span>Fade In</span>
                        <span className="font-mono text-amber-300 tabular-nums">
                          {(selectedClip.fadeIn ?? 1.0).toFixed(1)}s
                        </span>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="5"
                        step="0.2"
                        value={selectedClip.fadeIn ?? 1.0}
                        onChange={(e) => {
                          const val = parseFloat(e.target.value);
                          setTimelineClips((prev) =>
                            prev.map((c) => (c.id === selectedClip.id ? { ...c, fadeIn: val } : c))
                          );
                        }}
                        className="w-full accent-cyan-400 cursor-pointer"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-[10px] text-slate-300 mb-1">
                        <span>Fade Out</span>
                        <span className="font-mono text-amber-300 tabular-nums">
                          {(selectedClip.fadeOut ?? 1.5).toFixed(1)}s
                        </span>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="5"
                        step="0.2"
                        value={selectedClip.fadeOut ?? 1.5}
                        onChange={(e) => {
                          const val = parseFloat(e.target.value);
                          setTimelineClips((prev) =>
                            prev.map((c) => (c.id === selectedClip.id ? { ...c, fadeOut: val } : c))
                          );
                        }}
                        className="w-full accent-cyan-400 cursor-pointer"
                      />
                    </div>
                  </div>

                  <label className="flex items-center justify-between p-2 rounded-lg bg-[#050A17] border border-indigo-400/25 text-xs text-slate-200 cursor-pointer">
                    <span>បន្ថយភ្លេងស្វ័យប្រវត្តិពេលមានសន្ទនា (Auto-Duck)</span>
                    <input
                      type="checkbox"
                      checked={selectedClip.autoDuck !== false}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        updateClipsWithHistory((prev) =>
                          prev.map((c) => (c.id === selectedClip.id ? { ...c, autoDuck: checked } : c))
                        );
                      }}
                      className="accent-indigo-400 w-4 h-4 cursor-pointer"
                    />
                  </label>
                </div>
              )}

              {/* VISUALIZER INSPECTOR */}
              {selectedClip.trackId === "visualizer" && (
                <div className="space-y-2.5 pt-2 border-t border-fuchsia-400/25">
                  <div>
                    <label className="block text-[11px] text-fuchsia-200 font-semibold mb-1">
                      គំរូ Neon Visualizer:
                    </label>
                    <select
                      value={selectedClip.visualizerPresetId || "angkor_wat_ring"}
                      onChange={(e) => {
                        const vid = e.target.value as VisualizerPresetId;
                        const meta = VISUALIZER_PRESETS.find((v) => v.id === vid);
                        updateClipsWithHistory((prev) =>
                          prev.map((c) =>
                            c.id === selectedClip.id
                              ? {
                                  ...c,
                                  visualizerPresetId: vid,
                                  name: meta?.name || c.name,
                                  visualizerColor: meta?.primaryColor || c.visualizerColor,
                                  visualizerSecondaryColor: meta?.secondaryColor || c.visualizerSecondaryColor
                                }
                              : c
                          )
                        );
                      }}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-[#050A17] border border-fuchsia-400/40 text-xs text-white outline-none"
                    >
                      {VISUALIZER_PRESETS.map((vp) => (
                        <option key={vp.id} value={vp.id}>
                          {vp.khmerName}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="p-2 rounded-lg bg-[#050A17] border border-fuchsia-400/25 text-[10px] text-slate-200 flex items-center justify-between cursor-pointer">
                      <span>ពណ៌ចម្បង</span>
                      <input
                        type="color"
                        value={selectedClip.visualizerColor || "#22D3EE"}
                        onChange={(e) => {
                          const col = e.target.value;
                          setTimelineClips((prev) =>
                            prev.map((c) => (c.id === selectedClip.id ? { ...c, visualizerColor: col } : c))
                          );
                        }}
                        className="w-6 h-5 bg-transparent border-0 cursor-pointer"
                      />
                    </label>
                    <label className="p-2 rounded-lg bg-[#050A17] border border-fuchsia-400/25 text-[10px] text-slate-200 flex items-center justify-between cursor-pointer">
                      <span>ពណ៌បន្ទាប់</span>
                      <input
                        type="color"
                        value={selectedClip.visualizerSecondaryColor || "#E879F9"}
                        onChange={(e) => {
                          const col = e.target.value;
                          setTimelineClips((prev) =>
                            prev.map((c) =>
                              c.id === selectedClip.id ? { ...c, visualizerSecondaryColor: col } : c
                            )
                          );
                        }}
                        className="w-6 h-5 bg-transparent border-0 cursor-pointer"
                      />
                    </label>
                  </div>
                </div>
              )}

              {/* AUDIO & VIDEO VOLUME */}
              {(selectedClip.trackId === "audio" || selectedClip.trackId === "video") && (
                <div className="space-y-2 pt-2 border-t border-cyan-400/20">
                  <div className="flex justify-between text-[11px] text-slate-200">
                    <span>កម្រិតសំឡេង (Volume):</span>
                    <span className="font-mono text-amber-300 tabular-nums">
                      {selectedClip.muted ? "Muted" : `${Math.round((selectedClip.volume ?? 1) * 100)}%`}
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.05"
                    value={selectedClip.volume ?? 1}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value);
                      setTimelineClips((prev) =>
                        prev.map((c) => (c.id === selectedClip.id ? { ...c, volume: val, muted: val === 0 } : c))
                      );
                    }}
                    className="w-full accent-emerald-400 cursor-pointer"
                  />
                </div>
              )}

              {/* X / Y POSITION FOR TEXT, STICKER & VISUALIZER */}
              {(selectedClip.trackId === "sticker" ||
                selectedClip.trackId === "text" ||
                selectedClip.trackId === "visualizer") && (
                <div className="space-y-2 pt-2 border-t border-cyan-400/20">
                  <div>
                    <div className="flex justify-between text-[11px] text-slate-200 mb-1">
                      <span>ទីតាំងផ្តេក (X):</span>
                      <span className="font-mono text-amber-300 tabular-nums">
                        {Math.round((selectedClip.x ?? (selectedClip.trackId === "sticker" ? 0.12 : 0.5)) * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0.05"
                      max="0.95"
                      step="0.01"
                      value={selectedClip.x ?? (selectedClip.trackId === "sticker" ? 0.12 : 0.5)}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value);
                        setTimelineClips((prev) =>
                          prev.map((c) => (c.id === selectedClip.id ? { ...c, x: val } : c))
                        );
                      }}
                      className="w-full accent-cyan-400 cursor-pointer"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-[11px] text-slate-200 mb-1">
                      <span>ទីតាំងបញ្ឈរ (Y):</span>
                      <span className="font-mono text-amber-300 tabular-nums">
                        {Math.round(
                          (selectedClip.y ??
                            (selectedClip.trackId === "text"
                              ? 0.82
                              : selectedClip.trackId === "visualizer"
                              ? 0.5
                              : 0.22)) * 100
                        )}
                        %
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0.06"
                      max="0.94"
                      step="0.01"
                      value={
                        selectedClip.y ??
                        (selectedClip.trackId === "text"
                          ? 0.82
                          : selectedClip.trackId === "visualizer"
                          ? 0.5
                          : 0.22)
                      }
                      onChange={(e) => {
                        const val = parseFloat(e.target.value);
                        setTimelineClips((prev) =>
                          prev.map((c) => (c.id === selectedClip.id ? { ...c, y: val } : c))
                        );
                      }}
                      className="w-full accent-cyan-400 cursor-pointer"
                    />
                  </div>
                </div>
              )}

              {/* SCALE, ROTATION, OPACITY FOR VISUAL LAYERS */}
              {(selectedClip.trackId === "video" ||
                selectedClip.trackId === "sticker" ||
                selectedClip.trackId === "text" ||
                selectedClip.trackId === "visualizer") && (
                <div className="space-y-2.5 pt-2 border-t border-cyan-400/20">
                  <div>
                    <div className="flex justify-between text-[11px] text-slate-200 mb-1">
                      <span>ទំហំ (Scale):</span>
                      <span className="font-mono text-amber-300 tabular-nums">
                        {Math.round((selectedClip.scale || 1) * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0.4"
                      max="2.2"
                      step="0.05"
                      value={selectedClip.scale || 1}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value);
                        setTimelineClips((prev) =>
                          prev.map((c) => (c.id === selectedClip.id ? { ...c, scale: val } : c))
                        );
                      }}
                      className="w-full accent-cyan-400 cursor-pointer"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-[11px] text-slate-200 mb-1">
                      <span>បង្វិល (Rotation):</span>
                      <span className="font-mono text-amber-300 tabular-nums">{selectedClip.rotation ?? 0}°</span>
                    </div>
                    <input
                      type="range"
                      min="-45"
                      max="45"
                      step="1"
                      value={selectedClip.rotation ?? 0}
                      onChange={(e) => {
                        const val = parseInt(e.target.value, 10);
                        setTimelineClips((prev) =>
                          prev.map((c) => (c.id === selectedClip.id ? { ...c, rotation: val } : c))
                        );
                      }}
                      className="w-full accent-cyan-400 cursor-pointer"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-[11px] text-slate-200 mb-1">
                      <span>កម្រិតច្បាស់ (Opacity):</span>
                      <span className="font-mono text-amber-300 tabular-nums">
                        {Math.round((selectedClip.opacity ?? 1) * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0.1"
                      max="1.0"
                      step="0.05"
                      value={selectedClip.opacity ?? 1}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value);
                        setTimelineClips((prev) =>
                          prev.map((c) => (c.id === selectedClip.id ? { ...c, opacity: val } : c))
                        );
                      }}
                      className="w-full accent-cyan-400 cursor-pointer"
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2 text-xs font-mono pt-2 border-t border-cyan-400/20">
                <div className="bg-[#050A17] p-2 rounded-lg border border-cyan-400/25">
                  <span className="text-[10px] text-cyan-200 block">Start</span>
                  <span className="text-amber-300 font-bold">{selectedClip.startTime.toFixed(2)}s</span>
                </div>
                <div className="bg-[#050A17] p-2 rounded-lg border border-cyan-400/25">
                  <span className="text-[10px] text-cyan-200 block">Duration</span>
                  <span className="text-amber-300 font-bold">{selectedClip.duration.toFixed(2)}s</span>
                </div>
              </div>
            </div>
          ) : (
            <div className="text-center p-5 text-slate-300 text-xs space-y-2">
              <div>ជ្រើសរើស Clip ក្នុង Timeline ដើម្បីកែសម្រួល Layer &amp; Motion</div>
              <div className="text-[10px] text-cyan-300">
                អាចអូសរំកិល កាត់គែម ចុច ✕ ឬចុច Delete ដើម្បីលុប Clip ណាមួយបានភ្លាមៗ
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 3. BOTTOM MULTI-TRACK CAPCUT TIMELINE */}
      <div className="h-60 studio-header border-t flex flex-col shrink-0 select-none">
        <div className="h-9 studio-surface border-b px-4 flex items-center justify-between text-xs">
          <div className="flex items-center gap-3">
            <span className="font-future font-bold text-xs tracking-wider text-luminous-cyan">
              J.K STUDIOAI TIMELINE
            </span>
            <span className="hidden md:inline text-[10px] text-slate-300">
              អូស Clip ដើម្បីប្តូរទីតាំង • អូសគែមឆ្វេង/ស្តាំដើម្បីកាត់ • ចុច ✕ ឬ Delete ដើម្បីលុប
            </span>
          </div>

          <div className="flex items-center gap-2">
            {selectedClip && (
              <button
                onClick={() => handleDeleteClip(selectedClip.id)}
                className="px-2 py-0.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/50 text-rose-200 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
                <span>លុប Clip</span>
              </button>
            )}

            <div className="flex items-center gap-1 bg-[#040814] px-2 py-0.5 rounded-lg border border-cyan-400/30 text-slate-200">
              <button
                onClick={() => setPixelsPerSecond((prev) => Math.max(24, prev - 8))}
                className="hover:text-white cursor-pointer px-1"
              >
                -
              </button>
              <span className="text-[11px] font-mono text-amber-300 tabular-nums">{pixelsPerSecond}px/s</span>
              <button
                onClick={() => setPixelsPerSecond((prev) => Math.min(96, prev + 8))}
                className="hover:text-white cursor-pointer px-1"
              >
                +
              </button>
            </div>

            <button
              onClick={() => setSnapEnabled(!snapEnabled)}
              title="Snap to Grid"
              className={`p-1 rounded cursor-pointer ${
                snapEnabled ? "bg-cyan-500/25 text-cyan-200" : "text-slate-300 hover:text-white"
              }`}
            >
              <Grid className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={handleSyncProjectToTimeline}
              title="Auto Sync Story Scenes"
              className="p-1 rounded text-amber-300 hover:bg-cyan-500/15 cursor-pointer"
            >
              <Magnet className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="flex-1 flex overflow-x-auto overflow-y-auto scrollbar-none relative">
          {/* Sticky Track Headers with Add / Mute-Hide / Lock / Clear */}
          <div className="w-44 studio-surface border-r shrink-0 sticky left-0 z-20">
            <div className="h-6 border-b studio-input px-2 flex items-center text-[9px] font-mono text-[var(--studio-muted)] tabular-nums">
              LAYERS ({timelineClips.length})
            </div>
            {TRACK_CONFIG.map((t) => {
              const st = trackStates[t.id] || { muted: false, hidden: false, locked: false };
              const isAudioTrack = t.id === "audio" || t.id === "music";
              return (
                <div
                  key={t.id}
                  className="h-9 border-b border-cyan-400/15 px-2 flex items-center justify-between text-[11px] font-semibold text-cyan-100"
                >
                  <span className={`truncate ${st.hidden ? "opacity-40 line-through" : ""}`}>{t.name}</span>
                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      title={`បន្ថែមចូល ${t.name}`}
                      onClick={() => {
                        if (t.id === "text") {
                          handleAddTextPresetClip(TEXT_MOTION_PRESETS[0]);
                        } else if (t.id === "effect") {
                          handleAddOrUpdateFluxFxClip("club_lasers");
                        } else if (t.id === "sticker") {
                          handleAddRealSticker(REAL_STICKERS[0].khmerName, REAL_STICKERS[0].imageUrl);
                        } else if (t.id === "visualizer") {
                          setActiveRail("visualizer");
                        } else if (t.id === "music" || t.id === "audio") {
                          setActiveRail("audio");
                        } else {
                          setActiveRail("media");
                        }
                      }}
                      className="p-1 rounded hover:bg-cyan-500/20 text-amber-300 cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      title={isAudioTrack ? "Mute/Unmute Audio Track" : "Hide/Show Track"}
                      onClick={() =>
                        setTrackStates((prev) => ({
                          ...prev,
                          [t.id]: isAudioTrack
                            ? { ...prev[t.id], muted: !prev[t.id].muted }
                            : { ...prev[t.id], hidden: !prev[t.id].hidden }
                        }))
                      }
                      className={`p-1 rounded cursor-pointer ${
                        (isAudioTrack ? st.muted : st.hidden)
                          ? "bg-amber-500/25 text-amber-300"
                          : "hover:bg-cyan-500/15 text-slate-300"
                      }`}
                    >
                      {isAudioTrack ? (
                        st.muted ? <VolumeX className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />
                      ) : st.hidden ? (
                        <EyeOff className="w-3 h-3" />
                      ) : (
                        <Eye className="w-3 h-3" />
                      )}
                    </button>
                    <button
                      type="button"
                      title={st.locked ? "ដោះសោ Track" : "ចាក់សោ Track"}
                      onClick={() =>
                        setTrackStates((prev) => ({
                          ...prev,
                          [t.id]: { ...prev[t.id], locked: !prev[t.id].locked }
                        }))
                      }
                      className={`p-1 rounded cursor-pointer ${
                        st.locked ? "bg-cyan-500/25 text-cyan-200" : "hover:bg-cyan-500/15 text-slate-300"
                      }`}
                    >
                      {st.locked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                    </button>
                    <button
                      type="button"
                      title={`លុបទាំងអស់ក្នុង Track ${t.name}`}
                      onClick={() => handleClearTrack(t.id)}
                      className="p-1 rounded hover:bg-rose-500/25 text-slate-400 hover:text-rose-300 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div
            ref={timelineLaneAreaRef}
            className="flex-1 relative min-w-[600px]"
            style={{ width: `${Math.max(600, totalDuration * pixelsPerSecond + 160)}px` }}
            onClick={(e) => {
              if (totalDuration <= 0) return;
              const rect = e.currentTarget.getBoundingClientRect();
              const clickX = e.clientX - rect.left;
              const rawTime = Math.max(0, Math.min(totalDuration, clickX / pixelsPerSecond));
              setCurrentTime(snapEnabled ? Math.round(rawTime * 4) / 4 : rawTime);
            }}
          >
            {/* Time Ruler */}
            <div className="h-6 border-b border-cyan-400/20 bg-[#050A17] flex relative">
              {Array.from({ length: Math.max(6, Math.ceil(totalDuration / 2) + 1) }).map((_, i) => {
                const sec = i * 2;
                return (
                  <div
                    key={sec}
                    className="absolute top-0 bottom-0 border-l border-cyan-400/20 pl-1 font-mono text-[9px] text-cyan-200"
                    style={{ left: `${sec * pixelsPerSecond}px` }}
                  >
                    00:{sec.toString().padStart(2, "0")}
                  </div>
                );
              })}
            </div>

            {/* Tracks with Drop Support, Drag Move, Edge Trim Handles, and Inline Delete */}
            {TRACK_CONFIG.map((trackCfg) => {
              const trackKey = trackCfg.id;
              const isLocked = trackStates[trackKey]?.locked;
              const isHidden = trackStates[trackKey]?.hidden || trackStates[trackKey]?.muted;
              return (
                <div
                  key={trackKey}
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (dragOverTrack !== trackKey) setDragOverTrack(trackKey);
                  }}
                  onDragLeave={() => {
                    if (dragOverTrack === trackKey) setDragOverTrack(null);
                  }}
                  onDrop={(e) => handleDropOnTimelineTrack(e, trackKey)}
                  className={`h-9 border-b border-cyan-400/15 relative transition-colors ${
                    dragOverTrack === trackKey
                      ? "bg-cyan-500/20 ring-1 ring-inset ring-cyan-300"
                      : "bg-[#040814]"
                  } ${isHidden ? "opacity-50" : ""}`}
                >
                  {timelineClips
                    .filter((c) => c.trackId === trackKey)
                    .map((clip) => {
                      const isSel = clip.id === selectedClipId;
                      return (
                        <div
                          key={clip.id}
                          onMouseDown={(e) => {
                            e.stopPropagation();
                            setSelectedClipId(clip.id);
                            if (clip.sceneId) setSelectedSceneId(clip.sceneId);
                            if (isLocked) return;
                            timelineDragRef.current = {
                              mode: "move",
                              clipId: clip.id,
                              startX: e.clientX,
                              origStartTime: clip.startTime,
                              origDuration: clip.duration,
                              historySaved: false
                            };
                          }}
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedClipId(clip.id);
                          }}
                          className={`group absolute top-1 bottom-1 rounded-md px-2.5 flex items-center justify-between gap-1 text-[10px] font-semibold text-white overflow-hidden transition-shadow ${
                            trackCfg.colorClass
                          } ${isLocked ? "cursor-not-allowed" : "cursor-grab active:cursor-grabbing"} ${
                            isSel ? "ring-2 ring-amber-300 z-10 brightness-110" : "hover:brightness-110"
                          } ${clip.muted ? "opacity-45" : ""}`}
                          style={{
                            left: `${clip.startTime * pixelsPerSecond}px`,
                            width: `${Math.max(32, clip.duration * pixelsPerSecond)}px`
                          }}
                        >
                          {/* Left Trim Handle */}
                          <div
                            onMouseDown={(e) => {
                              e.stopPropagation();
                              if (isLocked) return;
                              setSelectedClipId(clip.id);
                              timelineDragRef.current = {
                                mode: "trim-left",
                                clipId: clip.id,
                                startX: e.clientX,
                                origStartTime: clip.startTime,
                                origDuration: clip.duration,
                                historySaved: false
                              };
                            }}
                            title="អូសដើម្បីកាត់ផ្នែកខាងឆ្វេង"
                            className="absolute left-0 top-0 bottom-0 w-1.5 bg-white/25 hover:bg-amber-300 cursor-ew-resize z-20"
                          />

                          <div className="flex items-center gap-1.5 min-w-0 flex-1 pl-0.5">
                            {trackKey === "sticker" && clip.mediaUrl && (
                              <img
                                src={clip.mediaUrl}
                                alt={clip.name}
                                referrerPolicy="no-referrer"
                                className="w-4 h-4 rounded object-cover shrink-0 pointer-events-none"
                              />
                            )}
                            {trackKey === "music" && clip.loop !== false && clip.loopMode !== "none" && (
                              <Repeat className="w-3 h-3 text-amber-200 shrink-0" />
                            )}
                            {trackKey === "visualizer" && (
                              <Disc className="w-3 h-3 text-cyan-200 shrink-0" />
                            )}
                            {clip.muted && <VolumeX className="w-3 h-3 text-amber-200 shrink-0" />}
                            <span className="truncate">{clip.text || clip.name}</span>
                          </div>

                          {/* Inline Delete Button */}
                          {!isLocked && (
                            <button
                              type="button"
                              title="លុប Clip នេះ"
                              onMouseDown={(e) => e.stopPropagation()}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDeleteClip(clip.id);
                              }}
                              className={`${
                                isSel ? "opacity-100" : "opacity-0 group-hover:opacity-100"
                              } shrink-0 w-4 h-4 rounded bg-black/45 hover:bg-rose-600 text-white flex items-center justify-center transition-opacity cursor-pointer z-20 mr-0.5`}
                            >
                              <X className="w-2.5 h-2.5" />
                            </button>
                          )}

                          {/* Right Trim Handle */}
                          <div
                            onMouseDown={(e) => {
                              e.stopPropagation();
                              if (isLocked) return;
                              setSelectedClipId(clip.id);
                              timelineDragRef.current = {
                                mode: "trim-right",
                                clipId: clip.id,
                                startX: e.clientX,
                                origStartTime: clip.startTime,
                                origDuration: clip.duration,
                                historySaved: false
                              };
                            }}
                            title="អូសដើម្បីកាត់ឬពន្យារផ្នែកខាងស្តាំ"
                            className="absolute right-0 top-0 bottom-0 w-1.5 bg-white/25 hover:bg-amber-300 cursor-ew-resize z-20"
                          />
                        </div>
                      );
                    })}
                </div>
              );
            })}

            {/* Playhead */}
            <div
              className="absolute top-0 bottom-0 w-[2px] bg-amber-300 pointer-events-none z-30 shadow-[0_0_8px_rgba(250,204,21,0.9)]"
              style={{ left: `${currentTime * pixelsPerSecond}px` }}
            >
              <div className="w-3 h-3 bg-amber-300 rotate-45 -ml-[5px] -mt-1" />
            </div>
          </div>
        </div>
      </div>

      {/* 4. 8K MASTER EXPORT MODAL */}
      {isExportModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="alen-panel rounded-2xl max-w-lg w-full p-6 space-y-5 text-white">
            <div className="flex items-center justify-between pb-3 border-b border-cyan-400/20">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-r from-cyan-400 to-amber-400 flex items-center justify-center text-slate-950 font-bold">
                  <Download className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-future font-bold text-sm text-luminous-cyan">
                    TRUE 8K MASTER EXPORT
                  </h3>
                  <p className="text-xs text-slate-200 font-mono">
                    {currentRes.width} × {currentRes.height} ({currentRes.aspectRatio})
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsExportModalOpen(false)}
                className="p-1 rounded-lg text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div className="p-3.5 rounded-xl bg-[#050A17] border border-cyan-400/25 space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-300">ម៉ាកយីហោ:</span>
                  <span className="font-bold text-luminous-gold">{brandConfig.brandName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-300">Filter:</span>
                  <span className="font-semibold text-cyan-200">{currentFilter.khmerName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-300">រក្សាសិទ្ធិ៖</span>
                  <span className="font-semibold text-white">
                    {brandConfig.copyrightNotice || "រក្សាសិទ្ធិផ្តាច់មុខដោយ J.K StudioAi"}
                  </span>
                </div>
              </div>

              {isExporting && (
                <div className="space-y-2 py-2">
                  <div className="flex justify-between text-xs">
                    <span className="text-cyan-200">{exportStatusText}</span>
                    <span className="font-mono text-amber-300">{exportProgress}%</span>
                  </div>
                  <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-cyan-400 to-amber-400 transition-all duration-300"
                      style={{ width: `${exportProgress}%` }}
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-cyan-400/20">
              <button
                onClick={() => setIsExportModalOpen(false)}
                disabled={isExporting}
                className="px-4 py-2 rounded-xl text-xs text-slate-200 hover:bg-slate-800 cursor-pointer disabled:opacity-40"
              >
                បោះបង់
              </button>
              <button
                onClick={handleExportTimelineVideo}
                disabled={isExporting || !hasPlayableClips}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-400 to-amber-400 text-slate-950 font-bold text-xs shadow-md cursor-pointer disabled:opacity-45"
              >
                {isExporting ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    កំពុង Export...
                  </>
                ) : (
                  <>
                    <Video className="w-4 h-4" />
                    Export វីដេអូ Timeline (.WebM HD)
                  </>
                )}
              </button>
              <button
                onClick={handleRun8KExport}
                disabled={isExporting}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0B152C] hover:bg-[#13244A] border border-cyan-400/50 text-cyan-100 font-bold text-xs cursor-pointer disabled:opacity-50"
              >
                <Download className="w-4 h-4 text-amber-300" />
                ទាញយក 8K Frame (PNG)
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
