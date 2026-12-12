import { useState, useEffect } from "react";
import {
  StoryProject,
  StudioTab,
  Scene,
  Character,
  BrandConfig,
  EraRealmId,
  TimelineClip,
  MediaAsset,
  TrackId,
  TrackMetaState,
  AiEngineId,
  AgentAppAction,
  StudioThemeId
} from "./types";
import { createEmptyStoryProject } from "./data/presets";
import { createDefaultCharacterBible } from "./data/studioAssets";
import {
  buildInitialTimelineFromProject,
  DEFAULT_TRACK_STATES,
  INITIAL_MEDIA_ASSETS
} from "./utils/timelineHelpers";
import { Header } from "./components/Header";
import { StorylineEditor } from "./components/StorylineEditor";
import { CharacterList } from "./components/CharacterList";
import { AITranslateModal } from "./components/AITranslateModal";
import { AIStoryGeneratorModal } from "./components/AIStoryGeneratorModal";
import { QuickVoiceStudio } from "./components/QuickVoiceStudio";
import { BatchStoryImporterModal } from "./components/BatchStoryImporterModal";
import { Cinema8KStudioModal } from "./components/Cinema8KStudioModal";
import { ChikAlongStudio } from "./components/ChikAlongStudio";
import { PromptVideoStudio } from "./components/PromptVideoStudio";
import { CinemaStudio } from "./components/CinemaStudio";
import { AjikaStudio } from "./components/AjikaStudio";
import { ThreeSceneStudio } from "./components/ThreeSceneStudio";
import { LiveVoiceStudio } from "./components/LiveVoiceStudio";
import { DownloaderWorkspace, DownloadedMediaItem } from "./components/DownloaderWorkspace";
import { FilmmakingWorkflowHub } from "./components/FilmmakingWorkflowHub";
import { GtpcCatalogStudio } from "./components/GtpcCatalogStudio";
import { AgentsAssistantChat } from "./components/AgentsAssistantChat";
import { OwnerWorkspaceModal } from "./components/OwnerWorkspaceModal";
import { OwnerProvider, useOwnerMode } from "./utils/ownerContext";
import { getBrandConfig, saveBrandConfig } from "./utils/brand";
import {
  AI_ENGINE_PROFILES,
  getAiEngineProfile,
  getStoredAiEngine,
  setStoredAiEngine
} from "./utils/aiRegistry";
import { applyStudioTheme, getStoredStudioTheme, getThemeOption } from "./utils/theme";
import { getStoredToolbarAutoHide } from "./components/ToolbarAutoHideRing";
import { Sparkles, ShieldCheck, Lock } from "lucide-react";

const VALID_STUDIO_TABS: StudioTab[] = [
  "workflow_guide",
  "gtpc_catalog",
  "downloader",
  "prompt_video",
  "cinema_ai",
  "ajika_studio",
  "three_stage",
  "chik_along",
  "storyline",
  "generator",
  "batch_import",
  "translate",
  "cinema_8k",
  "live_voice",
  "single_voice",
  "characters"
];

export default function App() {
  const [currentTab, setCurrentTab] = useState<StudioTab>("prompt_video");
  const [selectedAiEngine, setSelectedAiEngine] = useState<AiEngineId>(() => getStoredAiEngine());
  const [studioTheme, setStudioTheme] = useState<StudioThemeId>(() => getStoredStudioTheme());
  const [isAgentsChatOpen, setIsAgentsChatOpen] = useState<boolean>(false);
  const [toolbarAutoHide, setToolbarAutoHide] = useState<boolean>(() => getStoredToolbarAutoHide());

  useEffect(() => {
    applyStudioTheme(studioTheme);
  }, [studioTheme]);

  useEffect(() => {
    const onSync = (e: Event) => {
      setToolbarAutoHide(Boolean((e as CustomEvent<boolean>).detail));
    };
    window.addEventListener("jk-toolbar-autohide-sync", onSync);
    return () => window.removeEventListener("jk-toolbar-autohide-sync", onSync);
  }, []);

  const [project, setProject] = useState<StoryProject>(() => createEmptyStoryProject());
  const [timelineClips, setTimelineClips] = useState<TimelineClip[]>([]);
  const [mediaAssets, setMediaAssets] = useState<MediaAsset[]>(INITIAL_MEDIA_ASSETS);
  const [trackStates, setTrackStates] = useState<Record<TrackId, TrackMetaState>>(
    DEFAULT_TRACK_STATES
  );
  const [selectedClipId, setSelectedClipId] = useState<string | null>(null);
  const [brandConfig, setBrandConfig] = useState<BrandConfig>(getBrandConfig());
  const [isOwnerModalOpen, setIsOwnerModalOpen] = useState(false);
  const [notification, setNotification] = useState<string | null>(null);
  const [injectedPromptVideo, setInjectedPromptVideo] = useState<{
    id: string;
    url: string;
    duration: number;
    title: string;
    mediaType?: "video" | "image";
  } | null>(null);
  const [injectedAudioClip, setInjectedAudioClip] = useState<{
    id: string;
    url: string;
    duration: number;
    title: string;
    targetTrack?: "audio" | "music";
  } | null>(null);
  const [injectedVideoPrompt, setInjectedVideoPrompt] = useState<{
    id: string;
    text: string;
    narration?: string;
  } | null>(null);
  const [downloadedItems, setDownloadedItems] = useState<DownloadedMediaItem[]>([]);

  const showToast = (msg: string) => {
    setNotification(msg);
    setTimeout(() => setNotification(null), 3500);
  };

  const handleChangeAiEngine = (next: AiEngineId) => {
    setStoredAiEngine(next);
    setSelectedAiEngine(next);
    const prof = getAiEngineProfile(next);
    showToast(`បានប្តូរ AI Engine ទៅ ${prof.name}`);
  };

  const handleChangeStudioTheme = (next: StudioThemeId) => {
    const opt = applyStudioTheme(next);
    setStudioTheme(opt.id);
    showToast(`បានប្តូរ Theme Style ទៅ "${opt.khmerName}"`);
  };

  const switchTab = (tab: StudioTab) => {
    setCurrentTab(tab);
  };

  const handleUpdateProject = (nextProject: StoryProject) => {
    if (nextProject.id !== project.id) {
      const rebuilt = buildInitialTimelineFromProject(nextProject);
      setTimelineClips(rebuilt);
      setSelectedClipId(rebuilt[0]?.id || null);
    } else {
      const nextIds = new Set(nextProject.scenes.map((s) => s.id));
      const removedIds = new Set(
        project.scenes.filter((s) => !nextIds.has(s.id)).map((s) => s.id)
      );
      if (removedIds.size > 0) {
        setTimelineClips((clips) =>
          clips.filter((c) => !c.sceneId || !removedIds.has(c.sceneId))
        );
      }
    }
    setProject(nextProject);
  };

  const handleApplyTranslatedScenes = (scenes: Scene[], append: boolean) => {
    if (append) {
      setProject((prev) => ({
        ...prev,
        scenes: [...prev.scenes, ...scenes],
        updatedAt: Date.now()
      }));
      showToast(`បានបន្ថែម ${scenes.length} ឈុតសន្ទនាទៅក្នុងសាច់រឿង`);
    } else {
      const nextProj: StoryProject = {
        ...project,
        scenes,
        updatedAt: Date.now()
      };
      setProject(nextProj);
      const rebuilt = buildInitialTimelineFromProject(nextProj);
      setTimelineClips(rebuilt);
      setSelectedClipId(rebuilt[0]?.id || null);
      showToast(`បានជំនួសសាច់រឿងថ្មី ${scenes.length} ឈុតដោយជោគជ័យ`);
    }
    setCurrentTab("storyline");
  };

  const handleApplyBatchStory = (
    scenes: Scene[],
    append: boolean,
    title?: string,
    synopsis?: string,
    eraRealm?: EraRealmId
  ) => {
    if (append) {
      setProject((prev) => ({
        ...prev,
        eraRealm: eraRealm && eraRealm !== "auto" ? eraRealm : prev.eraRealm,
        characterBible: prev.characterBible || createDefaultCharacterBible(),
        scenes: [...prev.scenes, ...scenes],
        updatedAt: Date.now()
      }));
      showToast(`បានបន្ថែម ${scenes.length} ឈុតសន្ទនាពីសាច់រឿងដែលបានបកប្រែ`);
    } else {
      const nextProj: StoryProject = {
        id: `project-${Date.now()}`,
        title: title || "សាច់រឿងបកប្រែ AI ពេញលេញ",
        synopsis: synopsis || "បកប្រែ និងបំប្លែងឈុតសន្ទនាតាមអត្ថបទរឿងទាំងមូល",
        eraRealm: eraRealm || project.eraRealm || "auto",
        characterBible: project.characterBible || createDefaultCharacterBible(),
        scenes,
        createdAt: Date.now(),
        updatedAt: Date.now()
      };
      setProject(nextProj);
      const rebuilt = buildInitialTimelineFromProject(nextProj);
      setTimelineClips(rebuilt);
      setSelectedClipId(rebuilt[0]?.id || null);
      showToast(`បានបំប្លែងសាច់រឿង "${title || "ថ្មី"}" (${scenes.length} ឈុត) ដោយជោគជ័យ!`);
    }
    setCurrentTab("storyline");
  };

  const handleApplyGeneratedStory = (
    scenes: Scene[],
    append: boolean,
    title?: string,
    synopsis?: string,
    eraRealm?: EraRealmId
  ) => {
    if (append) {
      setProject((prev) => ({
        ...prev,
        eraRealm: eraRealm && eraRealm !== "auto" ? eraRealm : prev.eraRealm,
        characterBible: prev.characterBible || createDefaultCharacterBible(),
        scenes: [...prev.scenes, ...scenes],
        updatedAt: Date.now()
      }));
      showToast(`បានបន្ថែម ${scenes.length} ឈុតសន្ទនា`);
    } else {
      const nextProj: StoryProject = {
        id: `project-${Date.now()}`,
        title: title || "សាច់រឿង AI ថ្មី",
        synopsis: synopsis || "សាច់រឿងដែលបានបង្កើតដោយ AI",
        eraRealm: eraRealm || project.eraRealm || "auto",
        characterBible: project.characterBible || createDefaultCharacterBible(),
        scenes,
        createdAt: Date.now(),
        updatedAt: Date.now()
      };
      setProject(nextProj);
      const rebuilt = buildInitialTimelineFromProject(nextProj);
      setTimelineClips(rebuilt);
      setSelectedClipId(rebuilt[0]?.id || null);
      showToast(`បានបង្កើតសាច់រឿង "${title || "ថ្មី"}" ដោយជោគជ័យ`);
    }
    setCurrentTab("storyline");
  };

  const handleAddCharacterScene = (character: Character) => {
    const newScene: Scene = {
      id: `scene-${Date.now()}`,
      characterId: character.id,
      emotion: "ស្ងប់ស្ងាត់",
      text: ""
    };
    setProject((prev) => ({
      ...prev,
      scenes: [...prev.scenes, newScene],
      updatedAt: Date.now()
    }));
    showToast(`បានបន្ថែមបន្ទាត់សន្ទនាសម្រាប់ ${character.khmerName}`);
    setCurrentTab("storyline");
  };

  const handleExecuteAgentAppAction = async (action: AgentAppAction): Promise<string> => {
    const payload = action.payload || {};
    switch (action.type) {
      case "switch_tab": {
        const targetTab = String(payload.tab || "") as StudioTab;
        if (!VALID_STUDIO_TABS.includes(targetTab)) {
          throw new Error(`មិនស្គាល់ផ្ទាំង "${targetTab}" ទេ`);
        }
        setCurrentTab(targetTab);
        showToast(`Agent បានបើកផ្ទាំង "${targetTab}"`);
        return action.summaryKhmer || `បានប្តូរទៅផ្ទាំង ${targetTab}`;
      }
      case "set_ai_engine": {
        const targetEngine = String(payload.engine || "") as AiEngineId;
        if (!AI_ENGINE_PROFILES.some((p) => p.id === targetEngine)) {
          throw new Error(`មិនស្គាល់ AI Engine "${targetEngine}" ទេ`);
        }
        handleChangeAiEngine(targetEngine);
        return action.summaryKhmer || `បានកំណត់ AI Engine ទៅ ${targetEngine}`;
      }
      case "generate_story": {
        const rawScenes = Array.isArray(payload.scenes) ? payload.scenes : [];
        if (rawScenes.length === 0) {
          throw new Error("គ្មានទិន្នន័យឈុតសាច់រឿងសម្រាប់បញ្ចូល");
        }
        const formatted: Scene[] = rawScenes.map((s: any, idx: number) => ({
          id: `scene-agent-${Date.now()}-${idx}`,
          characterId: String(s?.characterId || "narrator"),
          emotion: String(s?.emotion || "ស្ងប់ស្ងាត់"),
          text: String(s?.text || "")
        }));
        handleApplyGeneratedStory(
          formatted,
          Boolean(payload.append),
          typeof payload.title === "string" ? payload.title : undefined,
          typeof payload.synopsis === "string" ? payload.synopsis : undefined,
          typeof payload.eraRealm === "string" ? (payload.eraRealm as EraRealmId) : undefined
        );
        return action.summaryKhmer || `បានបង្កើតសាច់រឿង ${formatted.length} ឈុត`;
      }
      case "add_scene": {
        const newScene: Scene = {
          id: `scene-agent-${Date.now()}`,
          characterId: String(payload.characterId || "narrator"),
          emotion: String(payload.emotion || "ស្ងប់ស្ងាត់"),
          text: String(payload.text || "")
        };
        setProject((prev) => ({
          ...prev,
          scenes: [...prev.scenes, newScene],
          updatedAt: Date.now()
        }));
        setCurrentTab("storyline");
        showToast("Agent បានបន្ថែមឈុតសន្ទនាថ្មី!");
        return action.summaryKhmer || "បានបន្ថែមឈុតសន្ទនាថ្មី ១ ឈុត";
      }
      case "update_brand": {
        const nextBrand: BrandConfig = {
          ...brandConfig,
          ...(typeof payload.brandName === "string" && payload.brandName.trim()
            ? { brandName: payload.brandName.trim() }
            : {}),
          ...(typeof payload.copyrightNotice === "string" && payload.copyrightNotice.trim()
            ? { copyrightNotice: payload.copyrightNotice.trim() }
            : {})
        };
        saveBrandConfig(nextBrand);
        setBrandConfig(nextBrand);
        showToast(`Agent បានកែឈ្មោះម៉ាកទៅ "${nextBrand.brandName}"`);
        return action.summaryKhmer || `បានកែ Brand ទៅ "${nextBrand.brandName}"`;
      }
      case "set_theme": {
        const nextTheme = String(payload.themeId || payload.theme || "alen_dark") as StudioThemeId;
        const opt = getThemeOption(nextTheme);
        handleChangeStudioTheme(opt.id);
        return action.summaryKhmer || `បានប្តូរ Theme ទៅ ${opt.name}`;
      }
      default:
        return action.summaryKhmer || "រួចរាល់";
    }
  };

  const isStoryGroup = ["storyline", "generator", "batch_import", "translate", "cinema_8k"].includes(
    currentTab
  );
  const isVoiceGroup = ["single_voice", "characters"].includes(currentTab);

  return (
    <OwnerProvider onOpenOwnerModal={() => setIsOwnerModalOpen(true)}>
      {currentTab === "chik_along" ? (
        <div className="min-h-screen studio-shell flex flex-col font-khmer alen-grid-bg">
          <ChikAlongStudio
            project={project}
            brandConfig={brandConfig}
            timelineClips={timelineClips}
            onChangeTimelineClips={setTimelineClips}
            mediaAssets={mediaAssets}
            onChangeMediaAssets={setMediaAssets}
            trackStates={trackStates}
            onChangeTrackStates={setTrackStates}
            selectedClipId={selectedClipId}
            onChangeSelectedClipId={setSelectedClipId}
            onUpdateProject={handleUpdateProject}
            onUpdateBrand={(newConfig) => {
              setBrandConfig(newConfig);
              showToast(`បានធ្វើបច្ចុប្បន្នភាពម៉ាក "${newConfig.brandName}" រួចរាល់`);
            }}
            onOpenBrandManager={() => setIsOwnerModalOpen(true)}
            onOpenBatchImporter={() => switchTab("batch_import")}
            onOpenPromptVideo={() => switchTab("prompt_video")}
            injectedPromptVideo={injectedPromptVideo}
            onConsumeInjectedPromptVideo={() => setInjectedPromptVideo(null)}
            injectedAudioClip={injectedAudioClip}
            onConsumeInjectedAudioClip={() => setInjectedAudioClip(null)}
            onSwitchToStoryline={() => switchTab("storyline")}
            onSwitchTab={switchTab}
            downloadedItems={downloadedItems}
            selectedAiEngine={selectedAiEngine}
            onChangeAiEngine={handleChangeAiEngine}
            onOpenAgentsChat={() => setIsAgentsChatOpen(true)}
            studioTheme={studioTheme}
            onChangeStudioTheme={handleChangeStudioTheme}
          />
        </div>
      ) : (
        <div className="min-h-screen studio-shell flex flex-col font-khmer alen-grid-bg selection:bg-cyan-400/30">
          <Header
            currentTab={currentTab}
            onTabChange={(tab) => switchTab(tab)}
            sceneCount={project.scenes.length}
            brandConfig={brandConfig}
            onOpenBrandManager={() => setIsOwnerModalOpen(true)}
            selectedAiEngine={selectedAiEngine}
            onChangeAiEngine={handleChangeAiEngine}
            onOpenAgentsChat={() => setIsAgentsChatOpen(true)}
            studioTheme={studioTheme}
            onChangeStudioTheme={handleChangeStudioTheme}
          />

          <main
            className={`studio-workspace-root flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pb-8 space-y-6 ${
              toolbarAutoHide ? "pt-12 md:pt-14" : "py-6 md:py-8"
            }`}
          >
            {isStoryGroup && (
              <div className="flex flex-wrap items-center gap-2 studio-surface p-2 rounded-2xl border">
                {[
                  { id: "storyline" as StudioTab, label: "ឈុតសាច់រឿង (Scenes)" },
                  { id: "generator" as StudioTab, label: "បង្កើតស្គ្រីប AI" },
                  { id: "batch_import" as StudioTab, label: "បញ្ចូលរឿងទាំងមូល AI" },
                  { id: "translate" as StudioTab, label: "បកប្រែ CapCut (SRT)" },
                  { id: "cinema_8k" as StudioTab, label: "8K Cinema Frame" }
                ].map((sub) => (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => switchTab(sub.id)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                      currentTab === sub.id
                        ? "bg-gradient-to-r from-cyan-400 to-amber-400 text-slate-950 shadow-md"
                        : "text-[var(--studio-muted)] hover:text-[var(--studio-text)] hover:bg-cyan-500/10"
                    }`}
                  >
                    {sub.label}
                  </button>
                ))}
              </div>
            )}

            {isVoiceGroup && (
              <div className="flex flex-wrap items-center gap-2 studio-surface p-2 rounded-2xl border">
                {[
                  { id: "single_voice" as StudioTab, label: "អានអត្ថបទជាសំឡេង AI (TTS)" },
                  { id: "characters" as StudioTab, label: "បញ្ជីតួអង្គសំឡេង (Voice Cast)" }
                ].map((sub) => (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => switchTab(sub.id)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                      currentTab === sub.id
                        ? "bg-gradient-to-r from-cyan-400 to-amber-400 text-slate-950 shadow-md"
                        : "text-[var(--studio-muted)] hover:text-[var(--studio-text)] hover:bg-cyan-500/10"
                    }`}
                  >
                    {sub.label}
                  </button>
                ))}
              </div>
            )}

            {currentTab === "workflow_guide" && (
              <FilmmakingWorkflowHub
                project={project}
                brandConfig={brandConfig}
                timelineClipCount={timelineClips.length}
                selectedAiEngine={selectedAiEngine}
                onSwitchTab={switchTab}
                onApplyGeneratedStory={handleApplyGeneratedStory}
                onShowToast={showToast}
              />
            )}

            {currentTab === "gtpc_catalog" && (
              <GtpcCatalogStudio
                selectedAiEngine={selectedAiEngine}
                onSwitchTab={switchTab}
                onSendToPromptVideo={(promptText, title, voiceoverKhmer) => {
                  setInjectedVideoPrompt({
                    id: `${Date.now()}`,
                    text: promptText,
                    narration: voiceoverKhmer
                  });
                  setCurrentTab("prompt_video");
                  showToast(`បានបញ្ជូន Prompt & Voiceover "${title}" ទៅ Prompt Video Studio!`);
                }}
                onApplyGeneratedStory={handleApplyGeneratedStory}
                onShowToast={showToast}
              />
            )}

            {currentTab === "downloader" && (
              <DownloaderWorkspace
                downloadedItems={downloadedItems}
                onAddDownloadedItem={(item) => {
                  setDownloadedItems((prev) => [item, ...prev.filter((x) => x.id !== item.id)]);
                }}
                onUpdateDownloadedItem={(id, patch) => {
                  setDownloadedItems((prev) =>
                    prev.map((x) => (x.id === id ? { ...x, ...patch } : x))
                  );
                  if (patch.status === "completed") {
                    showToast("បានទាញយកវីដេអូភាគចប់សព្វគ្រប់!");
                  }
                }}
                onRemoveDownloadedItem={(id) => {
                  setDownloadedItems((prev) => prev.filter((x) => x.id !== id));
                }}
                onSendToEditor={(videoUrl, durationSec, title) => {
                  setInjectedPromptVideo({
                    id: `${Date.now()}`,
                    url: videoUrl,
                    duration: durationSec,
                    title
                  });
                  setCurrentTab("chik_along");
                  showToast(`បានបញ្ជូន "${title}" ចូលកាត់តវីដេអូ Pro!`);
                }}
              />
            )}

            {currentTab === "prompt_video" && (
              <PromptVideoStudio
                brandConfig={brandConfig}
                selectedAiEngine={selectedAiEngine}
                onChangeAiEngine={handleChangeAiEngine}
                onOpenCinemaAi={() => switchTab("cinema_ai")}
                injectedPrompt={injectedVideoPrompt}
                onConsumeInjectedPrompt={() => setInjectedVideoPrompt(null)}
                onSendToTimeline={(videoUrl, duration, title) => {
                  setInjectedPromptVideo({
                    id: `${Date.now()}`,
                    url: videoUrl,
                    duration,
                    title
                  });
                  setCurrentTab("chik_along");
                  showToast(`បានបញ្ជូនវីដេអូ "${title}" ចូលកាត់តវីដេអូ Pro!`);
                }}
              />
            )}

            {currentTab === "cinema_ai" && (
              <CinemaStudio
                brandConfig={brandConfig}
                selectedAiEngine={selectedAiEngine}
                onChangeAiEngine={handleChangeAiEngine}
                onSendStoryboardScenes={(scenes, title, synopsis, eraRealm) => {
                  handleApplyGeneratedStory(scenes, false, title, synopsis, eraRealm);
                }}
                onSendVideoToTimeline={(videoUrl, duration, title) => {
                  setInjectedPromptVideo({
                    id: `${Date.now()}`,
                    url: videoUrl,
                    duration,
                    title
                  });
                  setCurrentTab("chik_along");
                  showToast(`បានបញ្ជូនវីដេអូភាពយន្ត "${title}" ចូលកាត់តវីដេអូ Pro!`);
                }}
                onSendAudioToTimeline={(audioUrl, duration, title, targetTrack) => {
                  setInjectedAudioClip({
                    id: `${Date.now()}`,
                    url: audioUrl,
                    duration,
                    title,
                    targetTrack
                  });
                  setCurrentTab("chik_along");
                  showToast(`បានបញ្ជូនសំឡេង "${title}" ចូល Track កាត់ត Pro!`);
                }}
              />
            )}

            {currentTab === "ajika_studio" && (
              <AjikaStudio
                brandConfig={brandConfig}
                selectedAiEngine={selectedAiEngine}
                onChangeAiEngine={handleChangeAiEngine}
                onSendScenesToStoryline={(scenes, title, synopsis, eraRealm) => {
                  handleApplyGeneratedStory(scenes, false, title, synopsis, eraRealm);
                }}
                onSendVideoToTimeline={(videoUrl, duration, title) => {
                  setInjectedPromptVideo({
                    id: `${Date.now()}`,
                    url: videoUrl,
                    duration,
                    title
                  });
                  setCurrentTab("chik_along");
                  showToast(`បានបញ្ជូនភាពយន្ត AJIKA "${title}" ចូលកាត់តវីដេអូ Pro!`);
                }}
              />
            )}

            {currentTab === "three_stage" && (
              <ThreeSceneStudio
                selectedAiEngine={selectedAiEngine}
                onChangeAiEngine={handleChangeAiEngine}
                onSendVideoToTimeline={(videoUrl, duration, title) => {
                  setInjectedPromptVideo({
                    id: `${Date.now()}`,
                    url: videoUrl,
                    duration,
                    title,
                    mediaType: "video"
                  });
                  setCurrentTab("chik_along");
                  showToast(`បានបញ្ជូនវីដេអូ 3D "${title}" ចូលកាត់តវីដេអូ Pro!`);
                }}
                onSendImageToTimeline={(imageUrl, duration, title) => {
                  setInjectedPromptVideo({
                    id: `${Date.now()}`,
                    url: imageUrl,
                    duration,
                    title,
                    mediaType: "image"
                  });
                  setCurrentTab("chik_along");
                  showToast(`បានបញ្ជូនរូបភាព 3D "${title}" ចូលកាត់តវីដេអូ Pro!`);
                }}
              />
            )}

            {currentTab === "live_voice" && <LiveVoiceStudio />}

            {currentTab === "storyline" && (
              <StorylineEditor
                project={project}
                onUpdateProject={handleUpdateProject}
                onOpenTranslate={() => switchTab("translate")}
                onOpenGenerator={() => switchTab("generator")}
                onOpenBatchImport={() => switchTab("batch_import")}
                onOpenCinema8K={() => switchTab("cinema_8k")}
                onOpenTimeline={() => switchTab("chik_along")}
                brandConfig={brandConfig}
                selectedAiEngine={selectedAiEngine}
                onChangeAiEngine={handleChangeAiEngine}
              />
            )}

            {currentTab === "batch_import" && (
              <BatchStoryImporterModal
                onApplyScenes={handleApplyBatchStory}
                onClose={() => switchTab("storyline")}
                selectedAiEngine={selectedAiEngine}
                onChangeAiEngine={handleChangeAiEngine}
              />
            )}

            {currentTab === "cinema_8k" && (
              <Cinema8KStudioModal
                scenes={project.scenes}
                brandConfig={brandConfig}
                eraRealm={project.eraRealm}
                characterBible={project.characterBible}
                onOpenBrandManager={() => setIsOwnerModalOpen(true)}
              />
            )}

            {currentTab === "translate" && (
              <AITranslateModal
                onApplyScenes={handleApplyTranslatedScenes}
                onClose={() => switchTab("storyline")}
                selectedAiEngine={selectedAiEngine}
                onChangeAiEngine={handleChangeAiEngine}
              />
            )}

            {currentTab === "generator" && (
              <AIStoryGeneratorModal
                onApplyScenes={handleApplyGeneratedStory}
                onClose={() => switchTab("storyline")}
                selectedAiEngine={selectedAiEngine}
                onChangeAiEngine={handleChangeAiEngine}
              />
            )}

            {currentTab === "single_voice" && (
              <QuickVoiceStudio
                selectedAiEngine={selectedAiEngine}
                onChangeAiEngine={handleChangeAiEngine}
              />
            )}

            {currentTab === "characters" && (
              <CharacterList onSelectForScene={handleAddCharacterScene} />
            )}
          </main>

          <footer className="studio-header border-t py-4 mt-10 text-xs">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="font-future font-bold text-xs text-[var(--studio-text)] tracking-wider">
                  {brandConfig.brandName || "J.K StudioAi"}
                </span>
                <span className="text-[var(--studio-muted)]">·</span>
                <span className="flex items-center gap-1.5 text-[var(--studio-muted)] font-semibold">
                  <ShieldCheck className="w-3.5 h-3.5 text-[var(--studio-accent-cyan)]" />
                  {brandConfig.copyrightNotice || "រក្សាសិទ្ធិផ្តាច់មុខដោយ J.K StudioAi"}
                </span>
              </div>

              <button
                type="button"
                onClick={() => setIsOwnerModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg studio-surface-2 border text-xs font-bold text-[var(--studio-muted)] hover:text-[var(--studio-text)] cursor-pointer"
              >
                <Lock className="w-3 h-3 text-[var(--studio-accent-gold)]" />
                <span>Owner</span>
              </button>
            </div>
          </footer>
        </div>
      )}

      {isOwnerModalOpen && (
        <OwnerWorkspaceModal
          brandConfig={brandConfig}
          onUpdateBrand={(newConfig) => {
            setBrandConfig(newConfig);
            showToast(`បានធ្វើបច្ចុប្បន្នភាពម៉ាក "${newConfig.brandName}" រួចរាល់`);
          }}
          selectedAiEngine={selectedAiEngine}
          onChangeAiEngine={handleChangeAiEngine}
          onOpenAgentsChat={() => setIsAgentsChatOpen(true)}
          onShowToast={showToast}
          onClose={() => setIsOwnerModalOpen(false)}
        />
      )}

      {notification && (
        <div className="fixed bottom-6 left-6 z-50 studio-surface px-4 py-2.5 rounded-xl shadow-lg border text-xs font-semibold flex items-center gap-2">
          <Sparkles className="w-3.5 h-3.5 text-[var(--studio-accent-gold)]" />
          {notification}
        </div>
      )}

      <OwnerGuardedAgentsChat
        isOpen={isAgentsChatOpen}
        onToggleOpen={setIsAgentsChatOpen}
        selectedAiEngine={selectedAiEngine}
        onChangeAiEngine={handleChangeAiEngine}
        currentTab={currentTab}
        project={project}
        brandConfig={brandConfig}
        timelineClipCount={timelineClips.length}
        onExecuteAppAction={handleExecuteAgentAppAction}
      />
    </OwnerProvider>
  );
}

const OwnerGuardedAgentsChat: React.FC<{
  isOpen: boolean;
  onToggleOpen: (open: boolean) => void;
  selectedAiEngine: AiEngineId;
  onChangeAiEngine: (engine: AiEngineId) => void;
  currentTab: StudioTab;
  project: StoryProject;
  brandConfig: BrandConfig;
  timelineClipCount: number;
  onExecuteAppAction: (action: AgentAppAction) => Promise<string>;
}> = (props) => {
  const { isOwnerUnlocked } = useOwnerMode();
  if (!isOwnerUnlocked) return null;
  return <AgentsAssistantChat {...props} />;
};


