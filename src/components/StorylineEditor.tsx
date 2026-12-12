import React, { useState, useRef, useEffect } from "react";
import {
  AiEngineId,
  CinemaFormat,
  EraRealmId,
  FluxVideoStyle,
  Scene,
  StoryProject,
  StudioMasterPreset,
  BrandConfig
} from "../types";
import { AiEngineSelector } from "./AiEngineSelector";
import { getStoredAiEngine, setStoredAiEngine } from "../utils/aiRegistry";
import { CHARACTERS, EMOTIONS, getCharacter } from "../data/characters";
import {
  createDefaultCharacterBible,
  ERA_REALM_PRESETS,
  getCharacterPortraitUrl
} from "../data/studioAssets";
import {
  synthesizeSceneAudio,
  exportCombinedAudio,
  generateSRT,
  generateVTT,
  downloadFile,
  formatDisplayTime,
  STUDIO_PRESETS,
  humanizeScriptDialogue,
  autoSyncStorylineDubbing,
  VoiceSynthesisEngine
} from "../utils/audio";
import {
  generateCharacterSceneVideo,
  generateFullStoryMovieVideo,
  MovieChapterMarker
} from "../utils/sceneVideoGenerator";
import { DEFAULT_BRAND_CONFIG } from "../utils/brand";
import {
  Play,
  Square,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Copy,
  Download,
  FileText,
  RefreshCw,
  Sparkles,
  CheckCircle2,
  Wand2,
  Info,
  BookOpen,
  Film,
  ShieldCheck,
  Video,
  UserCheck,
  Mic,
  AlertTriangle,
  Music,
  X
} from "lucide-react";
import { StudioVocalMaster } from "./StudioVocalMaster";
import { CharacterBibleModal } from "./CharacterBibleModal";

interface StorylineEditorProps {
  project: StoryProject;
  onUpdateProject: (updated: StoryProject) => void;
  onOpenTranslate: () => void;
  onOpenGenerator: () => void;
  onOpenBatchImport?: () => void;
  onOpenCinema8K?: () => void;
  onOpenTimeline?: () => void;
  brandConfig?: BrandConfig;
  selectedAiEngine?: AiEngineId;
  onChangeAiEngine?: (engine: AiEngineId) => void;
}

export const StorylineEditor: React.FC<StorylineEditorProps> = ({
  project,
  onUpdateProject,
  onOpenTranslate,
  onOpenGenerator,
  onOpenBatchImport,
  onOpenCinema8K,
  onOpenTimeline,
  brandConfig,
  selectedAiEngine,
  onChangeAiEngine
}) => {
  const [localAiEngine, setLocalAiEngine] = useState<AiEngineId>(() => getStoredAiEngine());
  const activeAiEngine = selectedAiEngine ?? localAiEngine;
  const handleEngineChange = (next: AiEngineId) => {
    setStoredAiEngine(next);
    setLocalAiEngine(next);
    onChangeAiEngine?.(next);
  };
  const [activeSceneIndex, setActiveSceneIndex] = useState<number | null>(null);
  const [isPlayingAll, setIsPlayingAll] = useState<boolean>(false);
  const [isGeneratingAll, setIsGeneratingAll] = useState<boolean>(false);
  const [generationProgress, setGenerationProgress] = useState<{ current: number; total: number } | null>(null);
  const [isCombiningAudio, setIsCombiningAudio] = useState<boolean>(false);
  const [exportNotice, setExportNotice] = useState<string | null>(null);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);
  const [humanizingIndex, setHumanizingIndex] = useState<number | null>(null);
  const [videoProgressById, setVideoProgressById] = useState<Record<string, { pct: number; msg: string }>>({});
  const [selectedFluxStyle, setSelectedFluxStyle] = useState<FluxVideoStyle>("flux_infinity");
  const [cinemaFormat, setCinemaFormat] = useState<CinemaFormat>("anamorphic_239");
  const [movieChapters, setMovieChapters] = useState<MovieChapterMarker[]>([]);
  const [isGeneratingFullMovie, setIsGeneratingFullMovie] = useState<boolean>(false);
  const [fullMovieProgress, setFullMovieProgress] = useState<{ pct: number; msg: string } | null>(null);
  const [fullMovieBlob, setFullMovieBlob] = useState<Blob | null>(null);
  const [isBibleModalOpen, setIsBibleModalOpen] = useState<boolean>(false);
  const [isAutoSyncingDubbing, setIsAutoSyncingDubbing] = useState<boolean>(false);
  const [dubbingSyncSummary, setDubbingSyncSummary] = useState<{
    matchedCount: number;
    characterSwitchedIndices: number[];
    rerecordIndices: number[];
    aiLabel?: string;
  } | null>(null);

  const [currentPreset, setCurrentPreset] = useState<StudioMasterPreset>(STUDIO_PRESETS.cinematic);
  const [isMasteringEnabled, setIsMasteringEnabled] = useState<boolean>(true);
  const [voiceEngine, setVoiceEngine] = useState<VoiceSynthesisEngine>("auto");
  const [customMusicFile, setCustomMusicFile] = useState<File | null>(null);

  const currentAudioRef = useRef<HTMLAudioElement | null>(null);
  const fullMovieVideoRef = useRef<HTMLVideoElement | null>(null);
  const playAllAbortRef = useRef<boolean>(false);
  const playAllResolveRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      playAllAbortRef.current = true;
      if (playAllResolveRef.current) {
        playAllResolveRef.current();
        playAllResolveRef.current = null;
      }
      if (currentAudioRef.current) {
        currentAudioRef.current.pause();
        currentAudioRef.current = null;
      }
    };
  }, []);

  const updateScene = (index: number, partial: Partial<Scene>) => {
    const newScenes = [...project.scenes];
    const current = newScenes[index];
    const updated: Scene = { ...current, ...partial };

    const didChangeDialogueOrEmotion =
      (partial.emotion !== undefined && partial.emotion !== current.emotion) ||
      (partial.text !== undefined && partial.text !== current.text) ||
      (partial.characterId !== undefined && partial.characterId !== current.characterId);

    if (didChangeDialogueOrEmotion && current.audioUrl && partial.audioUrl === undefined && partial.dubbingSyncStatus === undefined) {
      updated.dubbingSyncStatus = "needs_rerecord";
      updated.dubbingAlertKhmer =
        partial.emotion !== undefined && partial.emotion !== current.emotion
          ? `អារម្មណ៍ត្រូវបានប្តូរទៅ "${partial.emotion}" — សូមថតសំឡេងអារម្មណ៍ឡើងវិញដើម្បីឲ្យស៊ីនឹងឈុត!`
          : "អត្ថបទ ឬតួអង្គត្រូវបានកែប្រែ — សូមថតសំឡេងឡើងវិញដើម្បីឲ្យស៊ីគ្នា!";
    }

    newScenes[index] = updated;
    onUpdateProject({
      ...project,
      scenes: newScenes,
      updatedAt: Date.now()
    });
  };

  const handleHumanizeScene = async (index: number) => {
    const scene = project.scenes[index];
    if (!scene.text.trim()) return;

    setHumanizingIndex(index);
    setErrorNotice(null);
    try {
      const res = await humanizeScriptDialogue(
        scene.text,
        scene.characterId,
        scene.emotion,
        "បញ្ចូលសំឡេងភាពយន្ត",
        activeAiEngine
      );
      if (res.humanizedText) {
        updateScene(index, {
          text: res.humanizedText,
          rate: res.suggestedRate || scene.rate,
          pitch: res.suggestedPitch || scene.pitch,
          audioUrl: undefined,
          audioBlob: undefined,
          duration: undefined
        });
        setExportNotice(`បានកែលម្អពាក្យពេចន៍ឈុតទី ${index + 1} ឲ្យដូចមនុស្សបញ្ចូលសំឡេងពិត!`);
        setTimeout(() => setExportNotice(null), 3500);
      }
    } catch (err: any) {
      console.error("Failed to humanize scene dialogue:", err);
      setErrorNotice(err?.message || "មិនអាចកែលម្អពាក្យពេចន៍បានទេ");
    } finally {
      setHumanizingIndex(null);
    }
  };

  const handleGenerateSceneVideo = async (index: number) => {
    const scene = project.scenes[index];
    if (!scene.text.trim()) return;

    setErrorNotice(null);
    updateScene(index, { isGeneratingVideo: true });

    try {
      const derivedAspect: "16:9" | "9:16" =
        cinemaFormat === "vertical_916" ? "9:16" : "16:9";
      const result = await generateCharacterSceneVideo({
        scene,
        brandConfig: brandConfig || DEFAULT_BRAND_CONFIG,
        fluxStyle: selectedFluxStyle,
        eraRealm: project.eraRealm || "auto",
        characterBible: project.characterBible,
        storyTitle: project.title,
        storySynopsis: project.synopsis,
        aspectRatio: derivedAspect,
        cinemaFormat,
        studioPreset: isMasteringEnabled ? currentPreset : STUDIO_PRESETS.bypass,
        customMusicFile,
        onProgress: (pct, msg) => {
          setVideoProgressById((prev) => ({
            ...prev,
            [scene.id]: { pct, msg }
          }));
        }
      });

      updateScene(index, {
        videoUrl: result.videoUrl,
        videoBlob: result.videoBlob,
        audioUrl: result.audioUrl,
        audioBlob: result.audioBlob,
        duration: result.duration,
        videoDirectorNote: result.choreography.directorNoteKhmer,
        videoChoreography: result.choreography,
        videoStyle: selectedFluxStyle,
        isGeneratingVideo: false
      });

      setExportNotice(`បានបង្កើតវីដេអូ AI Flux Infinity ឈុតទី ${index + 1} រួចរាល់!`);
      setTimeout(() => setExportNotice(null), 4000);
    } catch (err: any) {
      console.error("Scene video generation error:", err);
      updateScene(index, { isGeneratingVideo: false });
      setErrorNotice(`មិនអាចបង្កើតវីដេអូឈុតទី ${index + 1}៖ ${err?.message || "Video synthesis failed"}`);
    } finally {
      setVideoProgressById((prev) => {
        const next = { ...prev };
        delete next[scene.id];
        return next;
      });
    }
  };

  const handleGenerateFullMovie = async () => {
    setErrorNotice(null);
    setIsGeneratingFullMovie(true);
    setFullMovieProgress({ pct: 4, msg: "កំពុងចាប់ផ្តើមបង្កើតភាពយន្តសាច់រឿងពេញ..." });

    try {
      const derivedAspect: "16:9" | "9:16" =
        cinemaFormat === "vertical_916" ? "9:16" : "16:9";
      const result = await generateFullStoryMovieVideo({
        project,
        brandConfig: brandConfig || DEFAULT_BRAND_CONFIG,
        fluxStyle: selectedFluxStyle,
        aspectRatio: derivedAspect,
        cinemaFormat,
        studioPreset: isMasteringEnabled ? currentPreset : STUDIO_PRESETS.bypass,
        customMusicFile,
        onProgress: (pct, msg) => setFullMovieProgress({ pct, msg })
      });

      setFullMovieBlob(result.videoBlob);
      setMovieChapters(result.chapters || []);
      onUpdateProject({
        ...project,
        scenes: result.updatedScenes,
        fullMovieUrl: result.videoUrl,
        fullMovieDuration: result.totalDuration,
        updatedAt: Date.now()
      });

      setExportNotice(
        `បានបង្កើតភាពយន្តសាច់រឿងពេញ (${result.totalDuration.toFixed(1)}s) រួចរាល់ ១០០%!`
      );
      setTimeout(() => setExportNotice(null), 5000);
    } catch (err: any) {
      console.error("Full movie generation error:", err);
      setErrorNotice(
        `មិនអាចបង្កើតភាពយន្តសាច់រឿងពេញបានទេ៖ ${err?.message || "Movie synthesis failed"}`
      );
    } finally {
      setIsGeneratingFullMovie(false);
      setFullMovieProgress(null);
    }
  };

  const addScene = (characterId: string = "narrator") => {
    const char = getCharacter(characterId);
    const newScene: Scene = {
      id: `scene-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      characterId,
      emotion: "ស្ងប់ស្ងាត់",
      text: "",
      rate: char.defaultRate,
      pitch: char.defaultPitch
    };
    onUpdateProject({
      ...project,
      scenes: [...project.scenes, newScene],
      updatedAt: Date.now()
    });
  };

  const removeScene = (index: number) => {
    const newScenes = project.scenes.filter((_, i) => i !== index);
    onUpdateProject({
      ...project,
      scenes: newScenes,
      updatedAt: Date.now()
    });
  };

  const duplicateScene = (index: number) => {
    const sceneToDup = project.scenes[index];
    const newScene: Scene = {
      ...sceneToDup,
      id: `scene-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      audioUrl: undefined,
      audioBlob: undefined,
      videoUrl: undefined,
      videoBlob: undefined,
      duration: undefined
    };
    const newScenes = [...project.scenes];
    newScenes.splice(index + 1, 0, newScene);
    onUpdateProject({
      ...project,
      scenes: newScenes,
      updatedAt: Date.now()
    });
  };

  const moveScene = (index: number, direction: "up" | "down") => {
    if (direction === "up" && index === 0) return;
    if (direction === "down" && index === project.scenes.length - 1) return;

    const targetIndex = direction === "up" ? index - 1 : index + 1;
    const newScenes = [...project.scenes];
    const temp = newScenes[index];
    newScenes[index] = newScenes[targetIndex];
    newScenes[targetIndex] = temp;

    onUpdateProject({
      ...project,
      scenes: newScenes,
      updatedAt: Date.now()
    });
  };

  const handleSynthesizeSingle = async (index: number) => {
    const scene = project.scenes[index];
    if (!scene.text.trim()) return null;

    setErrorNotice(null);
    updateScene(index, { isGenerating: true });
    try {
      const activePreset = isMasteringEnabled ? currentPreset : STUDIO_PRESETS.bypass;
      const { audioUrl, audioBlob, duration } = await synthesizeSceneAudio(scene, activePreset, {
        voiceEngine
      });
      updateScene(index, {
        audioUrl,
        audioBlob,
        duration,
        isGenerating: false,
        dubbingSyncStatus: "synced",
        dubbingAlertKhmer: undefined,
        syncedEmotionSnapshot: scene.emotion,
        syncedTextSnapshot: scene.text,
        syncedCharacterSnapshot: scene.characterId
      });
      return { audioUrl, duration };
    } catch (e: any) {
      console.error("Single voice synthesis error:", e);
      updateScene(index, { isGenerating: false });
      setErrorNotice(
        `មិនអាចបង្កើតសំឡេងឈុតទី ${index + 1} បានទេ៖ ${e?.message || "Voice synthesis failed"}`
      );
      return null;
    }
  };

  const handleAutoSyncDubbing = async () => {
    const nonEmptyScenes = project.scenes.filter((s) => s.text.trim().length > 0);
    if (nonEmptyScenes.length === 0) {
      setErrorNotice("សូមបញ្ចូលអត្ថបទសន្ទនាយ៉ាងតិច ១ ឈុតជាមុនសិន!");
      return;
    }

    setErrorNotice(null);
    setExportNotice(null);
    setIsAutoSyncingDubbing(true);

    try {
      const syncResp = await autoSyncStorylineDubbing({
        scenes: project.scenes,
        storyTitle: project.title,
        eraRealm: project.eraRealm,
        selectedModel: activeAiEngine
      });

      const activePreset = isMasteringEnabled ? currentPreset : STUDIO_PRESETS.bypass;
      const updatedScenes = [...project.scenes];
      const characterSwitchedIndices: number[] = [];
      const rerecordIndices: number[] = [];
      let matchedCount = 0;

      for (let i = 0; i < updatedScenes.length; i++) {
        const sc = updatedScenes[i];
        if (!sc.text.trim()) continue;
        const syncRow = syncResp.results.find((r) => r.sceneId === sc.id) || syncResp.results[i];
        if (!syncRow) continue;

        matchedCount++;
        const nextCharId = syncRow.matchedCharacterId || sc.characterId;
        const charChanged = nextCharId !== sc.characterId;
        if (charChanged) characterSwitchedIndices.push(i + 1);
        if (syncRow.needsEmotionRerecord) rerecordIndices.push(i + 1);

        const nextSceneDraft: Scene = {
          ...sc,
          characterId: nextCharId,
          rate: syncRow.suggestedRate || sc.rate,
          pitch: syncRow.suggestedPitch || sc.pitch,
          recommendedCharacterId: nextCharId,
          recommendedEmotion: syncRow.recommendedEmotion,
          dubbingSyncStatus: syncRow.needsEmotionRerecord ? "needs_rerecord" : "synced",
          dubbingAlertKhmer: syncRow.needsEmotionRerecord
            ? syncRow.reasonKhmer
            : undefined
        };

        const needsSynth = !sc.audioUrl || charChanged || sc.rate !== nextSceneDraft.rate || sc.pitch !== nextSceneDraft.pitch;
        if (needsSynth) {
          setGenerationProgress({ current: i + 1, total: updatedScenes.length });
          try {
            const audioRes = await synthesizeSceneAudio(nextSceneDraft, activePreset, {
              voiceEngine
            });
            nextSceneDraft.audioUrl = audioRes.audioUrl;
            nextSceneDraft.audioBlob = audioRes.audioBlob;
            nextSceneDraft.duration = audioRes.duration;
            nextSceneDraft.syncedEmotionSnapshot = nextSceneDraft.emotion;
            nextSceneDraft.syncedTextSnapshot = nextSceneDraft.text;
            nextSceneDraft.syncedCharacterSnapshot = nextSceneDraft.characterId;
          } catch (synthErr) {
            console.warn(`Auto-Sync TTS warning on scene ${i + 1}:`, synthErr);
          }
        } else {
          nextSceneDraft.syncedEmotionSnapshot = nextSceneDraft.emotion;
          nextSceneDraft.syncedTextSnapshot = nextSceneDraft.text;
          nextSceneDraft.syncedCharacterSnapshot = nextSceneDraft.characterId;
        }

        updatedScenes[i] = nextSceneDraft;
      }

      onUpdateProject({
        ...project,
        scenes: updatedScenes,
        updatedAt: Date.now()
      });

      const aiLabel = syncResp._aiMeta
        ? `${syncResp._aiMeta.resolvedEngine} · ${syncResp._aiMeta.liveBackendModel}`
        : undefined;
      setDubbingSyncSummary({
        matchedCount,
        characterSwitchedIndices,
        rerecordIndices,
        aiLabel
      });

      if (rerecordIndices.length > 0) {
        setExportNotice(
          `Auto-Sync AI Dubbing បានផ្គូផ្គង ${matchedCount} ឈុត — មាន ${rerecordIndices.length} ឈុត (#${rerecordIndices.join(", #")}) ត្រូវការថតសំឡេងអារម្មណ៍ឡើងវិញ!`
        );
      } else {
        setExportNotice(
          `Auto-Sync AI Dubbing បានផ្គូផ្គងសំឡេងតួអង្គខ្មែរទាំង ${matchedCount} ឈុតស៊ីគ្នាល្អឥតខ្ចោះ!`
        );
      }
    } catch (err: any) {
      console.error("Auto-Sync AI Dubbing error:", err);
      setErrorNotice(err?.message || "មិនអាចធ្វើ Auto-Sync AI Dubbing បានទេ");
    } finally {
      setIsAutoSyncingDubbing(false);
      setGenerationProgress(null);
    }
  };

  const handleRerecordSceneEmotion = async (index: number) => {
    const scene = project.scenes[index];
    if (!scene?.text.trim()) return;

    const targetEmotion = scene.recommendedEmotion || scene.emotion;
    const emotionProsodyMap: Record<string, { rate: string; pitch: string }> = {
      ស្ងប់ស្ងាត់: { rate: "-2%", pitch: "+0Hz" },
      សប្បាយរីករាយ: { rate: "+10%", pitch: "+12Hz" },
      សោកសៅ: { rate: "-12%", pitch: "-10Hz" },
      ខឹង: { rate: "+12%", pitch: "+8Hz" },
      អាថ៌កំបាំង: { rate: "-8%", pitch: "-12Hz" },
      ភ័យខ្លាច: { rate: "+14%", pitch: "+14Hz" },
      សង្ឃឹម: { rate: "+4%", pitch: "+6Hz" },
      ម៉ឺងម៉ាត់: { rate: "+2%", pitch: "-6Hz" },
      ក្លាហាន: { rate: "+8%", pitch: "+4Hz" }
    };
    const prosody = emotionProsodyMap[targetEmotion] || {};
    const nextScene: Scene = {
      ...scene,
      emotion: targetEmotion,
      rate: prosody.rate || scene.rate,
      pitch: scene.characterId === "ta_sok" ? "-24Hz" : prosody.pitch || scene.pitch,
      isGenerating: true
    };

    updateScene(index, nextScene);
    setErrorNotice(null);

    try {
      const activePreset = isMasteringEnabled ? currentPreset : STUDIO_PRESETS.bypass;
      const { audioUrl, audioBlob, duration } = await synthesizeSceneAudio(nextScene, activePreset, {
        voiceEngine
      });
      updateScene(index, {
        ...nextScene,
        audioUrl,
        audioBlob,
        duration,
        isGenerating: false,
        dubbingSyncStatus: "synced",
        dubbingAlertKhmer: undefined,
        syncedEmotionSnapshot: targetEmotion,
        syncedTextSnapshot: nextScene.text,
        syncedCharacterSnapshot: nextScene.characterId
      });
      setDubbingSyncSummary((prev) =>
        prev
          ? {
              ...prev,
              rerecordIndices: prev.rerecordIndices.filter((n) => n !== index + 1)
            }
          : null
      );
      setExportNotice(`បានថតសំឡេងអារម្មណ៍ "${targetEmotion}" សម្រាប់ឈុតទី #${index + 1} រួចរាល់!`);
      setTimeout(() => setExportNotice(null), 4000);
    } catch (err: any) {
      updateScene(index, { isGenerating: false });
      setErrorNotice(`មិនអាចថតសំឡេងឈុតទី ${index + 1}៖ ${err?.message || "TTS failed"}`);
    }
  };

  const handlePlaySingle = async (index: number) => {
    const scene = project.scenes[index];
    if (activeSceneIndex === index && currentAudioRef.current && !currentAudioRef.current.paused) {
      currentAudioRef.current.pause();
      setActiveSceneIndex(null);
      return;
    }

    if (currentAudioRef.current) {
      currentAudioRef.current.pause();
    }

    let audioSrc = scene.audioUrl;
    if (!audioSrc) {
      const res = await handleSynthesizeSingle(index);
      if (!res) return;
      audioSrc = res.audioUrl;
    }

    const audio = new Audio(audioSrc);
    currentAudioRef.current = audio;
    setActiveSceneIndex(index);

    audio.onended = () => {
      setActiveSceneIndex(null);
    };

    try {
      await audio.play();
    } catch (err: any) {
      console.error("Audio playback error:", err);
      setActiveSceneIndex(null);
      setErrorNotice("មិនអាចចាក់សំឡេងបានទេ សូមសាកល្បងម្តងទៀត");
    }
  };

  const handlePlayAll = async () => {
    if (isPlayingAll) {
      playAllAbortRef.current = true;
      if (currentAudioRef.current) {
        currentAudioRef.current.pause();
      }
      if (playAllResolveRef.current) {
        playAllResolveRef.current();
        playAllResolveRef.current = null;
      }
      setIsPlayingAll(false);
      setActiveSceneIndex(null);
      return;
    }

    playAllAbortRef.current = false;
    setErrorNotice(null);
    setIsPlayingAll(true);

    for (let i = 0; i < project.scenes.length; i++) {
      if (playAllAbortRef.current) break;
      const scene = project.scenes[i];
      if (!scene.text.trim()) continue;

      setActiveSceneIndex(i);

      let url = scene.audioUrl;
      if (!url) {
        const res = await handleSynthesizeSingle(i);
        if (!res || playAllAbortRef.current) continue;
        url = res.audioUrl;
      }

      if (playAllAbortRef.current) break;

      await new Promise<void>((resolve) => {
        playAllResolveRef.current = resolve;
        const audio = new Audio(url);
        currentAudioRef.current = audio;
        const done = () => {
          if (playAllResolveRef.current === resolve) {
            playAllResolveRef.current = null;
          }
          resolve();
        };
        audio.onended = done;
        audio.onerror = done;
        audio.play().catch(done);
      });
    }

    playAllAbortRef.current = false;
    playAllResolveRef.current = null;
    setIsPlayingAll(false);
    setActiveSceneIndex(null);
  };

  const handleGenerateAll = async () => {
    setErrorNotice(null);
    setIsGeneratingAll(true);
    setGenerationProgress({ current: 0, total: project.scenes.length });

    let successCount = 0;
    let nonEmptyCount = 0;
    for (let i = 0; i < project.scenes.length; i++) {
      setGenerationProgress({ current: i + 1, total: project.scenes.length });
      if (project.scenes[i].text.trim()) {
        nonEmptyCount++;
        const res = await handleSynthesizeSingle(i);
        if (res) successCount++;
      }
    }

    setIsGeneratingAll(false);
    setGenerationProgress(null);
    if (successCount > 0 && successCount === nonEmptyCount) {
      setExportNotice("បានបង្កើតសំឡេងស្ទូឌីយោគ្រប់ឈុតដោយជោគជ័យ!");
      setTimeout(() => setExportNotice(null), 3500);
    } else if (successCount > 0) {
      setExportNotice(`បានបង្កើតសំឡេង ${successCount}/${nonEmptyCount} ឈុត`);
      setTimeout(() => setExportNotice(null), 3500);
    }
  };

  const handleExportCombinedAudio = async () => {
    setErrorNotice(null);
    setIsCombiningAudio(true);
    try {
      const activePreset = isMasteringEnabled ? currentPreset : STUDIO_PRESETS.bypass;
      const blob = await exportCombinedAudio(project.scenes, activePreset, { voiceEngine });
      const ext = blob.type.includes("wav") ? "wav" : "mp3";
      const safeTitle = (project.title || "JK_StudioAi_Project").trim().replace(/\s+/g, "_");
      downloadFile(blob, `${safeTitle}_jika_master.${ext}`, blob.type);
      setExportNotice(`ទាញយកឯកសារសំឡេងពេញលេញកម្រិតស្ទូឌីយោ (${ext.toUpperCase()}) ជោគជ័យ!`);
      setTimeout(() => setExportNotice(null), 3500);
    } catch (e: any) {
      setErrorNotice(e?.message || "Failed to export audio");
    } finally {
      setIsCombiningAudio(false);
    }
  };

  const handleExportSRT = () => {
    const safeTitle = (project.title || "JK_StudioAi_Project").trim().replace(/\s+/g, "_");
    const srtContent = generateSRT(project.scenes);
    downloadFile(srtContent, `${safeTitle}.srt`, "text/plain");
    setExportNotice("ទាញយកឯកសារចំណងជើងរង .SRT សម្រាប់ CapCut ជោគជ័យ!");
    setTimeout(() => setExportNotice(null), 3500);
  };

  const handleExportVTT = () => {
    const safeTitle = (project.title || "JK_StudioAi_Project").trim().replace(/\s+/g, "_");
    const vttContent = generateVTT(project.scenes);
    downloadFile(vttContent, `${safeTitle}.vtt`, "text/vtt");
    setExportNotice("ទាញយកឯកសារ .VTT ជោគជ័យ!");
    setTimeout(() => setExportNotice(null), 3500);
  };

  const handleExportScript = () => {
    const safeTitle = (project.title || "JK_StudioAi_Project").trim().replace(/\s+/g, "_");
    const copyright = brandConfig?.copyrightNotice || "រក្សាសិទ្ធិផ្តាច់មុខដោយ J.K StudioAi";
    const lines = [
      `ចំណងជើង: ${project.title}`,
      `សង្ខេប: ${project.synopsis}`,
      `រក្សាសិទ្ធិ: ${copyright}`,
      `----------------------------------------`,
      ...project.scenes.map((s, idx) => {
        const char = getCharacter(s.characterId);
        return `[ឈុតទី ${idx + 1}] ${char.khmerName} (${char.name}) [${s.emotion}]:\n${s.text}\n`;
      })
    ];
    downloadFile(lines.join("\n"), `${safeTitle}_script.txt`, "text/plain");
  };

  const totalRuntimeSeconds = project.scenes.reduce((acc, s) => acc + (s.duration || 0), 0);

  return (
    <div className="space-y-6">
      <StudioVocalMaster
        currentPreset={currentPreset}
        onSelectPreset={setCurrentPreset}
        isMasteringEnabled={isMasteringEnabled}
        onToggleMastering={setIsMasteringEnabled}
      />

      {/* Project Header Banner */}
      <div className="alen-panel rounded-2xl p-6 space-y-4">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 pb-4 border-b border-cyan-400/20">
          <div className="flex-1 space-y-1.5 w-full">
            <input
              type="text"
              value={project.title}
              onChange={(e) => onUpdateProject({ ...project, title: e.target.value })}
              className="text-lg md:text-xl font-angkor text-luminous-gold bg-transparent border-b border-transparent hover:border-cyan-400/40 focus:border-cyan-300 outline-none w-full pb-0.5"
              placeholder="ចំណងជើងរឿង..."
            />
            <input
              type="text"
              value={project.synopsis}
              onChange={(e) => onUpdateProject({ ...project, synopsis: e.target.value })}
              className="text-xs text-slate-200 font-khmer bg-transparent border-b border-transparent hover:border-cyan-400/40 focus:border-cyan-300 outline-none w-full"
              placeholder="ការសង្ខេបដំណើររឿងដោយសង្ខេប..."
            />
          </div>
        </div>

        {/* Global Controls & Flux Style */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handlePlayAll}
              className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                isPlayingAll
                  ? "bg-amber-400 text-slate-950"
                  : "bg-gradient-to-r from-cyan-400 to-amber-400 text-slate-950 shadow-[0_0_16px_rgba(34,211,238,0.28)]"
              }`}
            >
              {isPlayingAll ? (
                <>
                  <Square className="w-3.5 h-3.5 fill-slate-950" />
                  ផ្អាកការចាក់ទាំងអស់
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5 fill-slate-950" />
                  ចាក់សំឡេងរឿងទាំងមូល
                </>
              )}
            </button>

            <button
              onClick={handleGenerateAll}
              disabled={isGeneratingAll || isAutoSyncingDubbing}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#091227] hover:bg-[#112042] text-cyan-100 border border-cyan-400/35 text-xs font-semibold transition-all cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-amber-300 ${isGeneratingAll ? "animate-spin" : ""}`} />
              {isGeneratingAll
                ? `កំពុងបង្កើត (${generationProgress?.current}/${generationProgress?.total})...`
                : "បង្កើតសំឡេងគ្រប់ឈុត"}
            </button>

            <button
              type="button"
              onClick={handleAutoSyncDubbing}
              disabled={isAutoSyncingDubbing || isGeneratingAll}
              title="ផ្គូផ្គងសំឡេងតួអង្គខ្មែរ Neural AI តាមពាក្យសន្ទនា និងជូនដំណឹងពេលត្រូវថតអារម្មណ៍ឡើងវិញ"
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-100 border border-emerald-400/50 text-xs font-bold transition-all cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Mic className={`w-3.5 h-3.5 text-emerald-300 ${isAutoSyncingDubbing ? "animate-spin" : ""}`} />
              <span>
                {isAutoSyncingDubbing
                  ? generationProgress
                    ? `Auto-Sync (${generationProgress.current}/${generationProgress.total})...`
                    : "កំពុងវិភាគ Auto-Sync..."
                  : "Auto-Sync AI Dubbing"}
              </span>
            </button>

            <AiEngineSelector
              value={activeAiEngine}
              onChange={handleEngineChange}
              taskHint="humanize"
              compact
            />

            <select
              value={voiceEngine}
              onChange={(e) => setVoiceEngine(e.target.value as VoiceSynthesisEngine)}
              className="px-3 py-2 rounded-xl bg-[#060C1C] border border-cyan-400/35 text-xs font-semibold text-cyan-200 outline-none cursor-pointer"
              title="ជ្រើសរើសម៉ាស៊ីនសំឡេង Neural TTS"
            >
              <option value="auto">សំឡេង៖ Auto Hybrid</option>
              <option value="gemini_lite">សំឡេង៖ Gemini 3.8 Lite WAV</option>
              <option value="gemini_pro">សំឡេង៖ Gemini 3.8 Pro Acting</option>
            </select>

            <select
              value={project.eraRealm || "auto"}
              onChange={(e) =>
                onUpdateProject({
                  ...project,
                  eraRealm: e.target.value as EraRealmId,
                  updatedAt: Date.now()
                })
              }
              className="px-3 py-2 rounded-xl bg-[#060C1C] border border-amber-400/40 text-xs font-semibold text-amber-200 outline-none cursor-pointer"
              title="ជ្រើសរើសសម័យកាល ប្រទេស និងសាសនា"
            >
              <option value="auto">សម័យកាល៖ ស្វ័យប្រវត្តិ (AI Auto)</option>
              {ERA_REALM_PRESETS.map((era) => (
                <option key={era.id} value={era.id}>
                  {era.khmerName}
                </option>
              ))}
            </select>

            <button
              onClick={() => setIsBibleModalOpen(true)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#091227] hover:bg-[#112042] text-emerald-200 border border-emerald-400/40 text-xs font-bold cursor-pointer"
            >
              <UserCheck className="w-3.5 h-3.5 text-emerald-300" />
              ចាក់សោមុខតួអង្គ
            </button>

            <select
              value={selectedFluxStyle}
              onChange={(e) => setSelectedFluxStyle(e.target.value as FluxVideoStyle)}
              className="px-3 py-2 rounded-xl bg-[#060C1C] border border-cyan-400/35 text-xs font-semibold text-cyan-200 outline-none cursor-pointer"
              title="រចនាប័ទ្មវីដេអូ Flux Infinity"
            >
              <option value="flux_infinity">Flux Infinity Style</option>
              <option value="alen_holo">Alen Future Hologram</option>
              <option value="angkor_gold">Angkor Celestial Gold</option>
              <option value="cyber_neon">Cyber Quantum Neon</option>
            </select>

            <select
              value={cinemaFormat}
              onChange={(e) => setCinemaFormat(e.target.value as CinemaFormat)}
              className="px-3 py-2 rounded-xl bg-[#060C1C] border border-cyan-400/35 text-xs font-semibold text-white outline-none cursor-pointer"
              title="ទម្រង់អេក្រង់ភាពយន្ត"
            >
              <option value="anamorphic_239">ភាពយន្តខ្នាតធំ 2.39:1 (Anamorphic)</option>
              <option value="widescreen_169">16:9 Full HD</option>
              <option value="vertical_916">9:16 TikTok / Reels</option>
            </select>

            <div className="flex items-center gap-1.5">
              <label className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#091227] hover:bg-[#112042] border border-indigo-400/40 text-indigo-100 text-xs font-semibold cursor-pointer">
                <Music className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                <span className="max-w-[140px] truncate">
                  {customMusicFile ? customMusicFile.name : "ភ្លេងផ្ទាល់ខ្លួន (MP3/WAV)"}
                </span>
                <input
                  type="file"
                  accept="audio/*"
                  onChange={(e) => {
                    const f = e.target.files?.[0] || null;
                    if (f) setCustomMusicFile(f);
                    e.target.value = "";
                  }}
                  className="hidden"
                />
              </label>
              {customMusicFile && (
                <button
                  type="button"
                  onClick={() => setCustomMusicFile(null)}
                  title="ដកភ្លេងចេញ"
                  className="p-2 rounded-xl bg-rose-500/20 border border-rose-400/40 text-rose-200 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <button
              onClick={handleGenerateFullMovie}
              disabled={isGeneratingFullMovie}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-300 to-cyan-400 text-slate-950 text-xs font-bold shadow-[0_0_20px_rgba(250,204,21,0.35)] cursor-pointer disabled:opacity-50"
            >
              <Film className={`w-3.5 h-3.5 ${isGeneratingFullMovie ? "animate-spin" : ""}`} />
              {isGeneratingFullMovie ? "កំពុងថតភាពយន្តពេញ..." : "បង្កើតភាពយន្តរឿងពេញ (Full AI Movie)"}
            </button>

            {onOpenTimeline && (
              <button
                onClick={onOpenTimeline}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-100 border border-cyan-400/50 text-xs font-bold cursor-pointer"
              >
                <Video className="w-3.5 h-3.5 text-amber-300" />
                J.K StudioAi Timeline Viewer
              </button>
            )}

            {onOpenBatchImport && (
              <button
                onClick={onOpenBatchImport}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#091227] hover:bg-[#112042] text-amber-200 border border-amber-400/35 text-xs font-bold cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5 text-amber-300" />
                បញ្ចូលរឿង AI
              </button>
            )}

            {onOpenCinema8K && (
              <button
                onClick={onOpenCinema8K}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#091227] hover:bg-[#112042] text-cyan-200 border border-cyan-400/30 text-xs font-bold cursor-pointer"
              >
                <Film className="w-3.5 h-3.5 text-cyan-300" />
                8K Cinema
              </button>
            )}

            <button
              onClick={onOpenTranslate}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#091227] hover:bg-[#112042] text-slate-100 border border-cyan-400/25 text-xs font-semibold cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-cyan-300" />
              បកប្រែ
            </button>

            <button
              onClick={onOpenGenerator}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#091227] hover:bg-[#112042] text-slate-100 border border-cyan-400/25 text-xs font-semibold cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              ស្គ្រីប AI
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleExportCombinedAudio}
              disabled={isCombiningAudio}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#091227] hover:bg-[#112042] text-amber-200 border border-amber-400/40 text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5 text-amber-300" />
              {isCombiningAudio ? "កំពុងច្របាច់..." : "ទាញយកសំឡេងពេញ"}
            </button>

            <button
              onClick={handleExportSRT}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#091227] hover:bg-[#112042] text-cyan-100 border border-cyan-400/30 text-xs font-semibold cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5 text-cyan-300" />
              SRT
            </button>

            <button
              onClick={handleExportVTT}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#091227] hover:bg-[#112042] text-cyan-100 border border-cyan-400/30 text-xs font-semibold cursor-pointer"
            >
              VTT
            </button>

            <button
              onClick={handleExportScript}
              title="ទាញយកស្គ្រីបអត្ថបទ TXT"
              className="p-2 rounded-xl bg-[#091227] hover:bg-[#112042] text-slate-200 border border-cyan-400/30 cursor-pointer"
            >
              <FileText className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between text-xs text-slate-200 pt-2 border-t border-cyan-400/20 gap-2">
          <div className="flex items-center gap-4 font-mono">
            <div>
              ចំនួនឈុតសន្ទនា: <span className="text-cyan-300 font-bold">{project.scenes.length} ឈុត</span>
            </div>
            <div>
              រយៈពេលសរុប:{" "}
              <span className="text-amber-300 font-bold">
                {formatDisplayTime(totalRuntimeSeconds || project.scenes.length * 3.5)}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 text-xs text-amber-200 font-medium bg-[#060C1C] px-3 py-1 rounded-lg border border-cyan-400/25">
            <ShieldCheck className="w-3.5 h-3.5 text-cyan-300" />
            <span>{brandConfig?.copyrightNotice || "រក្សាសិទ្ធិផ្តាច់មុខដោយ J.K StudioAi"}</span>
          </div>
        </div>

        {dubbingSyncSummary && (
          <div
            className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-xl border text-xs ${
              dubbingSyncSummary.rerecordIndices.length > 0
                ? "bg-amber-950/60 border-amber-400/50 text-amber-100"
                : "bg-emerald-950/60 border-emerald-400/50 text-emerald-100"
            }`}
          >
            <div className="flex items-center gap-2">
              {dubbingSyncSummary.rerecordIndices.length > 0 ? (
                <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
              )}
              <div>
                <span className="font-bold">
                  Auto-Sync AI Dubbing: បានផ្គូផ្គងតួអង្គ {dubbingSyncSummary.matchedCount} ឈុត
                </span>
                {dubbingSyncSummary.characterSwitchedIndices.length > 0 && (
                  <span className="ml-2 text-cyan-200">
                    (បានប្តូរសំឡេងតួអង្គឈុត #{dubbingSyncSummary.characterSwitchedIndices.join(", #")})
                  </span>
                )}
                {dubbingSyncSummary.rerecordIndices.length > 0 && (
                  <span className="ml-2 text-amber-200 font-semibold">
                    • ត្រូវការថតសំឡេងអារម្មណ៍ឡើងវិញ: ឈុត #{dubbingSyncSummary.rerecordIndices.join(", #")}
                  </span>
                )}
              </div>
            </div>
            {dubbingSyncSummary.aiLabel && (
              <span className="text-[10px] font-mono text-cyan-200 shrink-0">
                {dubbingSyncSummary.aiLabel}
              </span>
            )}
          </div>
        )}

        {exportNotice && (
          <div className="flex items-center gap-2 p-2.5 rounded-xl bg-cyan-950/70 border border-cyan-400/45 text-cyan-100 text-xs">
            <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
            {exportNotice}
          </div>
        )}

        {errorNotice && (
          <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-rose-950/70 border border-rose-400/50 text-rose-200 text-xs">
            <div className="flex items-center gap-2">
              <Info className="w-4 h-4 text-rose-300 shrink-0" />
              <span>{errorNotice}</span>
            </div>
            <button
              onClick={() => setErrorNotice(null)}
              className="text-rose-200 hover:text-white font-bold px-1.5 cursor-pointer"
            >
              ✕
            </button>
          </div>
        )}
        {fullMovieProgress && (
          <div className="p-3 rounded-xl bg-[#050A17] border border-amber-400/45 space-y-1.5">
            <div className="flex items-center justify-between text-xs text-amber-200 font-semibold">
              <span>{fullMovieProgress.msg}</span>
              <span className="font-mono text-cyan-300">{fullMovieProgress.pct}%</span>
            </div>
            <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-amber-400 via-yellow-300 to-cyan-400 transition-all duration-300"
                style={{ width: `${fullMovieProgress.pct}%` }}
              />
            </div>
          </div>
        )}

        {project.fullMovieUrl && (
          <div className="p-4 rounded-2xl bg-[#050A17] border border-amber-400/45 flex flex-col lg:flex-row items-center gap-5">
            <video
              ref={fullMovieVideoRef}
              src={project.fullMovieUrl}
              controls
              className="w-full lg:w-96 aspect-video rounded-xl border border-cyan-400/45 bg-black object-contain shadow-[0_0_24px_rgba(34,211,238,0.2)]"
            />
            <div className="flex-1 space-y-2.5 text-xs">
              <div className="font-angkor text-sm text-luminous-gold">
                ភាពយន្តខ្នាតធំពេញលេញ — {project.title}
              </div>
              <p className="text-slate-200 font-khmer leading-relaxed">
                រួមបញ្ចូលឈុតបើកឆាកភាពយន្ត 2.39:1 សំឡេងហ្គង/ភ្លេងភាពយន្ត ការសម្តែងកាយវិការតួអង្គច្រើននាក់ ចាក់សោមុខមាត់តាមសម័យកាល និងបញ្ជីតួសម្តែងបញ្ចប់។
              </p>
              {movieChapters.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {movieChapters.map((ch) => (
                    <button
                      key={ch.sceneId}
                      onClick={() => {
                        if (fullMovieVideoRef.current) {
                          fullMovieVideoRef.current.currentTime = ch.startSec;
                          fullMovieVideoRef.current.play().catch(() => {});
                        }
                      }}
                      className="px-2.5 py-1 rounded-lg bg-[#091227] hover:bg-cyan-500/20 border border-cyan-400/35 text-[11px] font-khmer text-cyan-100 hover:text-amber-200 transition-colors cursor-pointer"
                    >
                      ឈុតទី {ch.index}: {ch.characterName} ({formatDisplayTime(ch.startSec)})
                    </button>
                  ))}
                </div>
              )}
              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                {project.fullMovieDuration && (
                  <span className="px-2.5 py-1 rounded-lg bg-[#091227] border border-cyan-400/30 font-mono text-cyan-300">
                    រយៈពេល៖ {project.fullMovieDuration.toFixed(1)}s
                  </span>
                )}
                <button
                  onClick={() => {
                    const safeName = (project.title || "JK_StudioAi_Movie").trim().replace(/\s+/g, "_");
                    if (fullMovieBlob) {
                      downloadFile(
                        fullMovieBlob,
                        `${safeName}_Full_Movie.webm`,
                        "video/webm"
                      );
                    } else if (project.fullMovieUrl) {
                      const a = document.createElement("a");
                      a.href = project.fullMovieUrl;
                      a.download = `${safeName}_Full_Movie.webm`;
                      a.click();
                    }
                  }}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-400 to-amber-400 text-slate-950 font-bold text-xs cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  ទាញយកភាពយន្តពេញ (.WebM)
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Storyline Scenes List */}
      <div className="space-y-4">
        {project.scenes.length === 0 && (
          <div className="alen-panel rounded-2xl p-8 text-center space-y-3 border-dashed border-cyan-400/35">
            <BookOpen className="w-9 h-9 text-cyan-300 mx-auto opacity-85" />
            <div className="text-sm font-bold text-white font-khmer">
              មិនទាន់មានឈុតសន្ទនានៅឡើយទេ
            </div>
            <p className="text-xs text-slate-300 font-khmer max-w-lg mx-auto">
              សូមចុចជ្រើសរើសតួអង្គខាងក្រោមដើម្បីសរសេរឈុតថ្មី ឬប្រើ &quot;ស្គ្រីប AI&quot; / &quot;បញ្ចូលរឿង AI&quot; / &quot;បកប្រែ&quot; ដើម្បីបង្កើតសាច់រឿងផ្ទាល់ខ្លួនរបស់អ្នក។
            </p>
          </div>
        )}
        {project.scenes.map((scene, index) => {
          const char = getCharacter(scene.characterId);
          const portrait = getCharacterPortraitUrl(
            scene.characterId,
            project.eraRealm,
            project.characterBible
          );
          const isActive = activeSceneIndex === index;
          const isHumanizingThis = humanizingIndex === index;
          const vidProg = videoProgressById[scene.id];

          return (
            <div
              key={scene.id}
              className={`alen-panel rounded-2xl p-4 sm:p-5 transition-all ${
                isActive ? "border-cyan-300 ring-2 ring-cyan-400/40" : "hover:border-cyan-300/60"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-3 mb-3 pb-3 border-b border-cyan-400/20">
                <div className="flex flex-wrap items-center gap-2.5">
                  <img
                    src={portrait}
                    alt={char.khmerName}
                    referrerPolicy="no-referrer"
                    className="w-9 h-9 rounded-lg object-cover border border-cyan-400/50 bg-[#050A17]"
                  />

                  <span className="px-2 py-0.5 rounded text-[11px] font-mono font-bold bg-[#060C1C] text-cyan-300 border border-cyan-400/30">
                    #{index + 1}
                  </span>

                  <select
                    value={scene.characterId}
                    onChange={(e) => updateScene(index, { characterId: e.target.value })}
                    className="text-xs font-semibold font-khmer bg-[#060C1C] border border-cyan-400/35 rounded-lg px-2.5 py-1.5 text-white outline-none cursor-pointer"
                  >
                    {CHARACTERS.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.khmerName} ({c.name}) - {c.role}
                      </option>
                    ))}
                  </select>

                  <select
                    value={scene.emotion}
                    onChange={(e) => updateScene(index, { emotion: e.target.value })}
                    className="text-xs text-amber-200 bg-[#060C1C] border border-cyan-400/35 rounded-lg px-2.5 py-1.5 outline-none cursor-pointer"
                  >
                    {EMOTIONS.map((em) => (
                      <option key={em.id} value={em.label.split(" ")[0]}>
                        {em.label}
                      </option>
                    ))}
                  </select>

                  <button
                    onClick={() => handleHumanizeScene(index)}
                    disabled={isHumanizingThis || !scene.text.trim()}
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-400/15 hover:bg-amber-400/25 text-amber-200 border border-amber-400/40 text-[11px] font-semibold transition-colors cursor-pointer disabled:opacity-40"
                  >
                    <Wand2 className={`w-3 h-3 text-amber-300 ${isHumanizingThis ? "animate-spin" : ""}`} />
                    <span>{isHumanizingThis ? "កំពុងកែ..." : "កែលម្អពាក្យ AI"}</span>
                  </button>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    onClick={() => moveScene(index, "up")}
                    disabled={index === 0}
                    className="p-1.5 rounded text-slate-300 hover:text-white hover:bg-cyan-500/15 disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => moveScene(index, "down")}
                    disabled={index === project.scenes.length - 1}
                    className="p-1.5 rounded text-slate-300 hover:text-white hover:bg-cyan-500/15 disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => duplicateScene(index)}
                    className="p-1.5 rounded text-slate-300 hover:text-white hover:bg-cyan-500/15 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => removeScene(index)}
                    title="លុបឈុតនេះ"
                    className="p-1.5 rounded text-rose-400 hover:text-rose-200 hover:bg-rose-500/15 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="space-y-3">
                <textarea
                  rows={3}
                  value={scene.text}
                  onChange={(e) => updateScene(index, { text: e.target.value })}
                  placeholder={`សរសេរពាក្យពេចន៍សន្ទនាសម្រាប់ ${char.khmerName}...`}
                  className="w-full p-3 rounded-xl border border-cyan-400/30 focus:border-cyan-300 outline-none text-xs font-khmer leading-relaxed bg-[#060C1C] text-white resize-none"
                />

                {scene.dubbingSyncStatus === "needs_rerecord" && (
                  <div className="p-2.5 rounded-xl bg-amber-950/55 border border-amber-400/50 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                    <div className="flex items-start gap-2 text-amber-100">
                      <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                      <div className="space-y-0.5">
                        <div className="font-bold text-amber-200">
                          ត្រូវការថតសំឡេងអារម្មណ៍ឡើងវិញ (Emotion Re-recording Recommended)
                        </div>
                        <div className="text-[11px] text-amber-100">
                          {scene.dubbingAlertKhmer ||
                            `អារម្មណ៍ "${scene.recommendedEmotion || scene.emotion}" សមជាងសម្រាប់បន្ទាត់សន្ទនានេះ`}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRerecordSceneEmotion(index)}
                      disabled={scene.isGenerating || !scene.text.trim()}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-[11px] cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
                    >
                      <Mic className="w-3.5 h-3.5" />
                      <span>
                        ថតសំឡេងអារម្មណ៍ ({scene.recommendedEmotion || scene.emotion})
                      </span>
                    </button>
                  </div>
                )}

                {vidProg && (
                  <div className="p-2.5 rounded-xl bg-[#060C1C] border border-cyan-400/30 space-y-1.5">
                    <div className="flex justify-between text-[11px] text-cyan-200">
                      <span>{vidProg.msg}</span>
                      <span className="font-mono text-amber-300">{vidProg.pct}%</span>
                    </div>
                    <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-cyan-400 to-amber-400 transition-all"
                        style={{ width: `${vidProg.pct}%` }}
                      />
                    </div>
                  </div>
                )}

                {scene.videoUrl && (
                  <div className="p-3 rounded-xl bg-[#050A17] border border-cyan-400/35 flex flex-col sm:flex-row items-center gap-4">
                    <video
                      src={scene.videoUrl}
                      controls
                      className="w-full sm:w-64 aspect-video rounded-lg border border-cyan-400/40 bg-black object-cover"
                    />
                    <div className="flex-1 space-y-2 text-xs">
                      <div className="font-angkor text-luminous-cyan text-xs">
                        វីដេអូតួអង្គ {char.khmerName} (Face Lock &amp; Period Acting Ready)
                      </div>
                      {scene.videoDirectorNote && (
                        <p className="text-amber-200 font-khmer text-[11px]">{scene.videoDirectorNote}</p>
                      )}
                      {scene.videoChoreography?.costumeNoteKhmer && (
                        <p className="text-cyan-200 font-khmer text-[11px]">
                          • សំលៀកបំពាក់៖ {scene.videoChoreography.costumeNoteKhmer}
                        </p>
                      )}
                      {scene.videoChoreography?.architectureNoteKhmer && (
                        <p className="text-slate-200 font-khmer text-[11px]">
                          • ស្ថាបត្យកម្ម/សាសនា៖ {scene.videoChoreography.architectureNoteKhmer}
                        </p>
                      )}
                      {scene.videoChoreography?._aiMeta && (
                        <div className="text-[10px] font-mono text-cyan-300">
                          AI Live: {scene.videoChoreography._aiMeta.resolvedEngine} ·{" "}
                          {scene.videoChoreography._aiMeta.liveBackendModel}
                          {scene.videoChoreography._aiMeta.latencyMs
                            ? ` · ${scene.videoChoreography._aiMeta.latencyMs}ms`
                            : ""}
                        </div>
                      )}
                      <div className="flex flex-wrap gap-2">
                        <button
                          onClick={() => {
                            if (scene.videoBlob) {
                              downloadFile(scene.videoBlob, `jika_scene_${index + 1}_${char.id}.webm`, "video/webm");
                            }
                          }}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/40 text-cyan-100 font-semibold text-[11px] cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5 text-amber-300" />
                          ទាញយកវីដេអូ (.WebM)
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      onClick={() => handlePlaySingle(index)}
                      disabled={scene.isGenerating || !scene.text.trim()}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer disabled:opacity-40 ${
                        isActive
                          ? "bg-amber-400 text-slate-950"
                          : "bg-[#091227] hover:bg-[#112042] text-cyan-100 border border-cyan-400/35"
                      }`}
                    >
                      {scene.isGenerating ? (
                        <>
                          <RefreshCw className="w-3 h-3 animate-spin" />
                          កំពុងបង្កើតសំឡេង...
                        </>
                      ) : isActive ? (
                        <>
                          <Square className="w-3 h-3 fill-slate-950" />
                          ផ្អាក
                        </>
                      ) : (
                        <>
                          <Play className="w-3 h-3 fill-current" />
                          ស្តាប់សំឡេងឈុតនេះ
                        </>
                      )}
                    </button>

                    <button
                      onClick={() => handleGenerateSceneVideo(index)}
                      disabled={scene.isGeneratingVideo || !scene.text.trim()}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gradient-to-r from-cyan-400 to-amber-400 text-slate-950 text-xs font-bold transition-all cursor-pointer disabled:opacity-40 hover:brightness-110"
                    >
                      {scene.isGeneratingVideo ? (
                        <>
                          <RefreshCw className="w-3 h-3 animate-spin" />
                          កំពុងបង្កើតវីដេអូ...
                        </>
                      ) : (
                        <>
                          <Video className="w-3.5 h-3.5" />
                          Generate Scene Video
                        </>
                      )}
                    </button>

                    {scene.duration && (
                      <span className="text-[11px] font-mono text-amber-300 font-semibold">
                        {scene.duration.toFixed(1)}s
                      </span>
                    )}

                    {scene.audioBlob && (
                      <button
                        onClick={() => {
                          const ext = scene.audioBlob!.type.includes("wav") ? "wav" : "mp3";
                          downloadFile(
                            scene.audioBlob!,
                            `scene_${index + 1}_${char.id}.${ext}`,
                            scene.audioBlob!.type
                          );
                        }}
                        title="ទាញយកសំឡេងឈុតនេះ"
                        className="p-1.5 rounded-lg bg-[#091227] border border-cyan-400/25 text-cyan-200 hover:text-white cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <span className="text-[11px] text-slate-300 font-mono">
                    {scene.text.length} តួអក្សរ
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Add New Scene Row */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 alen-panel rounded-2xl border-dashed border-cyan-400/40">
        <span className="text-xs text-cyan-200 font-khmer font-semibold">
          បន្ថែមឈុតសន្ទនាថ្មីជាមួយតួអង្គ:
        </span>
        <div className="flex flex-wrap gap-2">
          {CHARACTERS.map((char) => (
            <button
              key={char.id}
              onClick={() => addScene(char.id)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#091227] hover:bg-cyan-500/20 text-white border border-cyan-400/30 text-xs font-semibold transition-all cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 text-amber-300" />
              {char.khmerName} ({char.role.split("/")[0].trim()})
            </button>
          ))}
        </div>
      </div>

      {isBibleModalOpen && (
        <CharacterBibleModal
          eraRealm={project.eraRealm || "auto"}
          characterBible={project.characterBible || createDefaultCharacterBible()}
          onChangeEraRealm={(era) =>
            onUpdateProject({ ...project, eraRealm: era, updatedAt: Date.now() })
          }
          onChangeBible={(bible) =>
            onUpdateProject({ ...project, characterBible: bible, updatedAt: Date.now() })
          }
          onClose={() => setIsBibleModalOpen(false)}
        />
      )}
    </div>
  );
};
