import React, { useState, useEffect, useMemo } from "react";
import {
  Lightbulb,
  ClipboardList,
  Camera,
  FolderKanban,
  Scissors,
  Palette,
  Box,
  AudioLines,
  CheckCircle2,
  Megaphone,
  Sparkles,
  ArrowRight,
  Check,
  Copy,
  Download,
  Maximize2,
  X,
  RotateCcw,
  Loader2,
  Clapperboard,
  Compass,
  BookOpen,
  Users,
  CalendarCheck,
  Clock,
  Film
} from "lucide-react";
import {
  AiEngineId,
  BrandConfig,
  EraRealmId,
  Scene,
  StoryProject,
  StudioTab
} from "../types";

export interface FilmmakingWorkflowHubProps {
  project: StoryProject;
  brandConfig: BrandConfig;
  timelineClipCount: number;
  selectedAiEngine: AiEngineId;
  onSwitchTab: (tab: StudioTab) => void;
  onApplyGeneratedStory: (
    scenes: Scene[],
    append: boolean,
    title?: string,
    synopsis?: string,
    eraRealm?: EraRealmId
  ) => void;
  onShowToast?: (message: string) => void;
}

type CreatorTrackId = "all" | "youtuber" | "filmmaker" | "creator" | "marketer";

interface StageToolLink {
  label: string;
  tab: StudioTab;
  role: string;
}

interface WorkflowStage {
  id: string;
  num: string;
  titleEn: string;
  titleKh: string;
  summary: string;
  tasks: string[];
  deliverable: string;
  recommendedFor: CreatorTrackId[];
  icon: React.ComponentType<{ className?: string }>;
  tools: StageToolLink[];
}

const WORKFLOW_STAGES: WorkflowStage[] = [
  {
    id: "idea",
    num: "01",
    titleEn: "Develop the Idea",
    titleKh: "អភិវឌ្ឍគំនិត និងសាច់រឿង",
    summary:
      "Turn a single concept into a structured 3-act script, clear narrative hook, and visual story outline.",
    tasks: ["Concept & Idea", "Research", "Story & Script", "Mind Mapping"],
    deliverable: "Structured multi-scene script & synopsis ready for breakdown",
    recommendedFor: ["youtuber", "filmmaker", "creator", "marketer"],
    icon: Lightbulb,
    tools: [
      { label: "បង្កើតស្គ្រីប AI (Scriptwriter)", tab: "generator", role: "Primary" },
      { label: "ឈុតសាច់រឿង (Scene Editor)", tab: "storyline", role: "Editor" }
    ]
  },
  {
    id: "pre_production",
    num: "02",
    titleEn: "Pre-Production",
    titleKh: "រៀបចំមុនការផលិត",
    summary:
      "Break full scripts into visual storyboards, consistent Character Face-Lock cast profiles, and shot lists.",
    tasks: [
      "Script Breakdown",
      "Storyboarding",
      "Shot List",
      "Location Scouting",
      "Casting & Crew",
      "Scheduling"
    ],
    deliverable: "Shot list, storyboard frames & locked character voice cast",
    recommendedFor: ["filmmaker", "youtuber", "marketer"],
    icon: ClipboardList,
    tools: [
      { label: "ភាពយន្ត AI (Storyboard & Face-Lock)", tab: "cinema_ai", role: "Storyboard" },
      { label: "បញ្ចូលរឿងទាំងមូល AI", tab: "batch_import", role: "Breakdown" },
      { label: "បញ្ជីតួអង្គសំឡេង (Voice Cast)", tab: "characters", role: "Casting" }
    ]
  },
  {
    id: "production",
    num: "03",
    titleEn: "Production",
    titleKh: "ដំណើរការថត និងផលិត AI",
    summary:
      "Direct keyframes, lighting, camera movement, and prompt-to-video motion sequences scene by scene.",
    tasks: [
      "Camera Setup",
      "Lighting",
      "Audio Recording",
      "Direction",
      "On-Set Management"
    ],
    deliverable: "Rendered video clips & talking character scenes",
    recommendedFor: ["filmmaker", "creator", "youtuber", "marketer"],
    icon: Camera,
    tools: [
      { label: "បង្កើតវីដេអូ AI (Prompt-to-Video)", tab: "prompt_video", role: "Video Gen" },
      { label: "AJIKA 5-Step Production", tab: "ajika_studio", role: "5-Step Film" }
    ]
  },
  {
    id: "data_management",
    num: "04",
    titleEn: "Data Management",
    titleKh: "គ្រប់គ្រងឯកសារ និងទិន្នន័យ",
    summary:
      "Collect downloaded reference footage, organize episode assets, and keep clean project backups.",
    tasks: [
      "Data Backup",
      "File Organization",
      "Footage Logging",
      "Storage Management"
    ],
    deliverable: "Organized media bin & portable JSON project backup",
    recommendedFor: ["filmmaker", "youtuber", "creator"],
    icon: FolderKanban,
    tools: [
      { label: "ទាញយកវីដេអូ (Media Organizer)", tab: "downloader", role: "Library" },
      { label: "បើក Media Bin ក្នុង Pro Timeline", tab: "chik_along", role: "Storage" }
    ]
  },
  {
    id: "editing",
    num: "05",
    titleEn: "Editing",
    titleKh: "កាត់តលំដាប់ភាពយន្ត",
    summary:
      "Assemble your rough cut and fine cut on a multi-track timeline with crisp transitions and story pacing.",
    tasks: ["Rough Cut", "Fine Cut", "Transitions", "Pacing & Rhythm"],
    deliverable: "Timed sequence with synchronized video, dialogue & B-roll",
    recommendedFor: ["youtuber", "filmmaker", "creator", "marketer"],
    icon: Scissors,
    tools: [
      { label: "កាត់តវីដេអូ Pro (ChikAlong Timeline)", tab: "chik_along", role: "NLE Timeline" }
    ]
  },
  {
    id: "color_grading",
    num: "06",
    titleEn: "Color Grading",
    titleKh: "កែពណ៌ និងបរិយាកាសភាពយន្ត",
    summary:
      "Balance exposure, apply cinema looks (Kodak 35mm, Teal & Orange, Golden Hour), and lock shot consistency.",
    tasks: ["Color Correction", "Color Grading", "Look & Mood", "Consistency"],
    deliverable: "Uniform cinematic color palette across every scene",
    recommendedFor: ["filmmaker", "creator", "marketer"],
    icon: Palette,
    tools: [
      { label: "កែពណ៌លើ Timeline Pro", tab: "chik_along", role: "Color Filters" },
      { label: "8K Cinema Frame Master", tab: "cinema_8k", role: "8K Color" }
    ]
  },
  {
    id: "vfx",
    num: "07",
    titleEn: "Visual Effects (VFX)",
    titleKh: "បែបផែន VFX និងឈុត 3D",
    summary:
      "Combine 3D camera staging, chroma-key compositing, dynamic lighting overlays, and clean visual effects.",
    tasks: [
      "Compositing",
      "CGI / 3D Elements",
      "Motion Graphics",
      "Tracking & Cleanup"
    ],
    deliverable: "Composited 3D/VFX shots ready for master timeline",
    recommendedFor: ["filmmaker", "creator", "marketer"],
    icon: Box,
    tools: [
      { label: "3D ឈុតឆាក (3D Camera Stage)", tab: "three_stage", role: "3D Rig" },
      { label: "ភាពយន្ត AI Hybrid Chroma Key", tab: "cinema_ai", role: "Composite" }
    ]
  },
  {
    id: "sound_design",
    num: "08",
    titleEn: "Sound Design & Mixing",
    titleKh: "រចនាសំឡេង និងការលាយបញ្ចូលគ្នា",
    summary:
      "Produce studio-grade Khmer & multilingual voiceovers, record live dialogue, and balance dialogue ducking.",
    tasks: [
      "Dialogue Editing",
      "Foley",
      "Background Score",
      "Mixing & Mastering"
    ],
    deliverable: "Balanced vocal clarity with warm 96kbps/studio mixing",
    recommendedFor: ["youtuber", "filmmaker", "creator", "marketer"],
    icon: AudioLines,
    tools: [
      { label: "អានអត្ថបទជាសំឡេង AI (TTS)", tab: "single_voice", role: "Voiceover" },
      { label: "សន្ទនាផ្ទាល់ (Gemini Live Voice)", tab: "live_voice", role: "Live Voice" },
      { label: "លាយ Track សំឡេង Pro", tab: "chik_along", role: "Audio Mixer" }
    ]
  },
  {
    id: "final_review",
    num: "09",
    titleEn: "Final Review & Delivery",
    titleKh: "ត្រួតពិនិត្យចុងក្រោយ និងនាំចេញ",
    summary:
      "Review pacing, verify bilingual subtitles (SRT), lock export resolution, and render clean master deliverables.",
    tasks: [
      "Review & Feedback",
      "Final Adjustments",
      "Export Settings",
      "Deliverables"
    ],
    deliverable: "Master video export + bilingual .SRT subtitle package",
    recommendedFor: ["youtuber", "filmmaker", "creator", "marketer"],
    icon: CheckCircle2,
    tools: [
      { label: "8K Cinema Frame Delivery", tab: "cinema_8k", role: "8K Master" },
      { label: "បកប្រែ CapCut & SRT Export", tab: "translate", role: "Subtitles" },
      { label: "Render WebM / Master Pro", tab: "chik_along", role: "Final Cut" }
    ]
  },
  {
    id: "distribution",
    num: "10",
    titleEn: "Distribution & Promotion",
    titleKh: "ចែកចាយ និងទីផ្សារផ្សព្វផ្សាយ",
    summary:
      "Tailor aspect ratios, hooks, titles, and hashtags for YouTube, TikTok/Reels, Pinterest Marketing, and Facebook.",
    tasks: [
      "Film Festivals",
      "Online Platforms",
      "Social Media",
      "Marketing Strategy"
    ],
    deliverable: "Platform-ready video specs, metadata & campaign copy",
    recommendedFor: ["youtuber", "creator", "marketer", "filmmaker"],
    icon: Megaphone,
    tools: [
      { label: "បើកប្រអប់ Export តាម Platform ខាងក្រោម", tab: "prompt_video", role: "Social Clips" }
    ]
  }
];

const CREATOR_TRACKS: Array<{
  id: CreatorTrackId;
  label: string;
  subtitle: string;
}> = [
  { id: "all", label: "All Creators", subtitle: "Full 10-Stage Studio Pipeline" },
  { id: "youtuber", label: "YouTubers", subtitle: "16:9 Hooks · Retention · Voiceover" },
  { id: "filmmaker", label: "Filmmakers", subtitle: "Storyboard · 3D VFX · Color Grade" },
  { id: "creator", label: "Content Creators", subtitle: "Fast Short-Form · Pacing · Audio" },
  { id: "marketer", label: "Video Marketers", subtitle: "Pinterest Pins · Reels · Conversion" }
];

interface ToolMapping {
  industryTool: string;
  category: string;
  studioEngine: string;
  capability: string;
  tab: StudioTab;
}

const ESSENTIAL_TOOL_MAPPINGS: ToolMapping[] = [
  {
    industryTool: "Adobe Premiere Pro",
    category: "Editing & Timeline",
    studioEngine: "ChikAlong Pro Timeline",
    capability: "Multi-track video/audio cutting, transitions, pacing & master render",
    tab: "chik_along"
  },
  {
    industryTool: "DaVinci Resolve",
    category: "Color Grading",
    studioEngine: "Color Filters & 8K Cinema",
    capability: "Kodak 35mm, Teal & Orange, Golden Hour looks & brightness/contrast",
    tab: "cinema_8k"
  },
  {
    industryTool: "Adobe After Effects",
    category: "VFX & Compositing",
    studioEngine: "Cinema AI Hybrid Studio",
    capability: "Chroma-key compositing, character face-lock & motion visual direction",
    tab: "cinema_ai"
  },
  {
    industryTool: "Adobe Photoshop",
    category: "Storyboards & Keyframes",
    studioEngine: "AJIKA 5-Step & Prompt Studio",
    capability: "Consistent visual keyframe generation, framing & thumbnail prep",
    tab: "ajika_studio"
  },
  {
    industryTool: "Adobe Audition",
    category: "Sound Design & Mixing",
    studioEngine: "Neural Voice & Live Studio",
    capability: "Khmer/global TTS, multi-speaker dialogue & track auto-ducking",
    tab: "single_voice"
  },
  {
    industryTool: "Cinema 4D (3D)",
    category: "3D Spatial Staging",
    studioEngine: "3D ឈុតឆាក (ThreeScene)",
    capability: "Interactive 3D scene camera choreography & spatial video export",
    tab: "three_stage"
  }
];

interface PlatformSpec {
  id: "youtube" | "shorts" | "pinterest" | "facebook";
  name: string;
  ratio: string;
  resolution: string;
  idealLength: string;
  hookRule: string;
  defaultTags: string[];
}

const PLATFORM_SPECS: PlatformSpec[] = [
  {
    id: "youtube",
    name: "YouTube Long-Form",
    ratio: "16:9 Widescreen",
    resolution: "3840 × 2160 (4K/8K)",
    idealLength: "4 – 15 min",
    hookRule: "Visual stakes + payoff promise in first 15 seconds",
    defaultTags: ["#AIVideo", "#AIStorytelling", "#Filmmaking", "#YouTubeTips", "#GenerativeAI"]
  },
  {
    id: "shorts",
    name: "Reels / TikTok / Shorts",
    ratio: "9:16 Vertical",
    resolution: "1080 × 1920 (60fps)",
    idealLength: "25 – 55 sec",
    hookRule: "Kinetic opening frame + bold subtitle hook under 2.0s",
    defaultTags: ["#AIVideo", "#ContentCreator", "#VideoEditing", "#AIContent", "#CreativeAI"]
  },
  {
    id: "pinterest",
    name: "Pinterest Video Marketing",
    ratio: "2:3 / 9:16 Vertical",
    resolution: "1000 × 1500 or 1080 × 1920",
    idealLength: "15 – 45 sec",
    hookRule: "Clean typography cover frame + step-by-step workflow value",
    defaultTags: [
      "#PinterestMarketing",
      "#AIStorytelling",
      "#AITools",
      "#DigitalCreator",
      "#VideoMarketing"
    ]
  },
  {
    id: "facebook",
    name: "Facebook & Feed Cinema",
    ratio: "4:5 / 16:9",
    resolution: "1080 × 1350 or 1920 × 1080",
    idealLength: "60 – 180 sec",
    hookRule: "Burned-in bilingual Khmer/English captions for silent autoplay",
    defaultTags: ["#Storytelling", "#FutureOfAI", "#Filmmaking", "#AIVideo", "#VideoMarketing"]
  }
];

const SUCCESS_PRINCIPLES = [
  {
    title: "Be Creative & Curious",
    khmer: "ច្នៃប្រឌិត និងស្វែងរកគំនិតថ្មី",
    icon: Sparkles
  },
  {
    title: "Keep Learning Everyday",
    khmer: "អភិវឌ្ឍជំនាញ AI និងភាពយន្តជាប្រចាំ",
    icon: BookOpen
  },
  {
    title: "Build a Strong Team",
    khmer: "ប្រើ AI Agents និងអ្នកឯកទេសរួមគ្នា",
    icon: Users
  },
  {
    title: "Plan & Stay Organized",
    khmer: "រៀបចំស្គ្រីប និងឯកសារតាមលំដាប់",
    icon: CalendarCheck
  },
  {
    title: "Be Patient & Consistent",
    khmer: "អត់ធ្មត់ កែលម្អ និងបន្តផលិតជាប់លាប់",
    icon: Clock
  }
];

const CREATOR_ROLES: Array<{ role: string; focus: string; tab: StudioTab }> = [
  { role: "Director", focus: "Story arc, blocking & cinematic pacing", tab: "cinema_ai" },
  { role: "Cinematographer", focus: "Lighting, 8K framing & lens look", tab: "ajika_studio" },
  { role: "Editor", focus: "Rough/fine cuts, transitions & rhythm", tab: "chik_along" },
  { role: "VFX Artist", focus: "3D staging, chroma key & composites", tab: "three_stage" },
  { role: "Sound Designer", focus: "Voiceovers, foley & dialogue mix", tab: "single_voice" },
  { role: "Content Creator", focus: "Hooks, multi-platform distribution", tab: "prompt_video" }
];

const STORAGE_PROGRESS_KEY = "jk_workflow_progress_v1";

const ALL_CAMPAIGN_HASHTAGS =
  "#AIVideo #AIStorytelling #GenerativeAI #AITools #VideoEditing #ContentCreator #Filmmaking #YouTubeTips #AIContent #CreativeAI #VideoMarketing #DigitalCreator #FutureOfAI #Storytelling #PinterestMarketing";

export const FilmmakingWorkflowHub: React.FC<FilmmakingWorkflowHubProps> = ({
  project,
  brandConfig,
  timelineClipCount,
  selectedAiEngine,
  onSwitchTab,
  onApplyGeneratedStory,
  onShowToast
}) => {
  const [selectedTrack, setSelectedTrack] = useState<CreatorTrackId>("all");
  const [activeStageId, setActiveStageId] = useState<string>("idea");
  const [completedTasks, setCompletedTasks] = useState<Record<string, boolean>>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_PROGRESS_KEY);
      return saved ? (JSON.parse(saved) as Record<string, boolean>) : {};
    } catch {
      return {};
    }
  });

  // Idea-to-Script real Gemini kickoff form — MUST start completely empty
  const [ideaPrompt, setIdeaPrompt] = useState<string>("");
  const [ideaGenre, setIdeaGenre] = useState<string>("cinematic drama");
  const [ideaTone, setIdeaTone] = useState<string>("engaging cinematic storytelling");
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [genError, setGenError] = useState<string | null>(null);
  const [generatedPreview, setGeneratedPreview] = useState<{
    title: string;
    synopsis: string;
    sceneCount: number;
  } | null>(null);

  // Stage 10 Distribution Pack builder — topic input starts completely empty
  const [activePlatform, setActivePlatform] = useState<PlatformSpec["id"]>("youtube");
  const [distTopic, setDistTopic] = useState<string>("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isPosterOpen, setIsPosterOpen] = useState<boolean>(false);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PROGRESS_KEY, JSON.stringify(completedTasks));
    } catch {
      // Ignore storage quota issues
    }
  }, [completedTasks]);

  const totalChecklistCount = useMemo(
    () => WORKFLOW_STAGES.reduce((acc, st) => acc + st.tasks.length, 0),
    []
  );

  const completedChecklistCount = useMemo(
    () =>
      WORKFLOW_STAGES.reduce(
        (acc, st) =>
          acc + st.tasks.filter((t) => Boolean(completedTasks[`${st.id}:${t}`])).length,
        0
      ),
    [completedTasks]
  );

  const completedStagesCount = useMemo(
    () =>
      WORKFLOW_STAGES.filter((st) =>
        st.tasks.every((t) => Boolean(completedTasks[`${st.id}:${t}`]))
      ).length,
    [completedTasks]
  );

  const activeStage = useMemo(
    () => WORKFLOW_STAGES.find((s) => s.id === activeStageId) || WORKFLOW_STAGES[0],
    [activeStageId]
  );

  const selectedPlatformSpec = useMemo(
    () => PLATFORM_SPECS.find((p) => p.id === activePlatform) || PLATFORM_SPECS[0],
    [activePlatform]
  );

  const toggleTask = (stageId: string, taskName: string) => {
    const key = `${stageId}:${taskName}`;
    setCompletedTasks((prev) => ({
      ...prev,
      [key]: !prev[key]
    }));
  };

  const toggleAllStageTasks = (stage: WorkflowStage) => {
    const allDone = stage.tasks.every((t) => Boolean(completedTasks[`${stage.id}:${t}`]));
    setCompletedTasks((prev) => {
      const next = { ...prev };
      for (const task of stage.tasks) {
        next[`${stage.id}:${task}`] = !allDone;
      }
      return next;
    });
  };

  const resetProgress = () => {
    setCompletedTasks({});
    onShowToast?.("បានកំណត់បញ្ជីត្រួតពិនិត្យផលិតកម្មឡើងវិញ (Reset)");
  };

  const handleGenerateFromIdea = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = ideaPrompt.trim();
    if (!trimmed) {
      setGenError("សូមវាយបញ្ចូលគំនិតសាច់រឿង ឬប្រធានបទវីដេអូរបស់អ្នកជាមុនសិន។");
      return;
    }

    setIsGenerating(true);
    setGenError(null);
    try {
      const res = await fetch("/api/ai/generate-story", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: trimmed,
          genre: ideaGenre,
          characterCount: 3,
          tone: ideaTone,
          selectedModel: selectedAiEngine
        })
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || data.error || "មិនអាចបង្កើតស្គ្រីប AI បានទេ");
      }
      const rawScenes = Array.isArray(data.scenes) ? data.scenes : [];
      if (rawScenes.length === 0) {
        throw new Error("AI មិនទាន់បានបង្កើតឈុតសន្ទនាទេ សូមសាកល្បងម្ដងទៀត");
      }
      const formattedScenes: Scene[] = rawScenes.map((s: any, idx: number) => ({
        id: `scene-wf-${Date.now()}-${idx}`,
        characterId: String(s?.characterId || "narrator"),
        emotion: String(s?.emotion || "ស្ងប់ស្ងាត់"),
        text: String(s?.text || "")
      }));

      setGeneratedPreview({
        title: String(data.title || "គម្រោងវីដេអូ AI ថ្មី"),
        synopsis: String(data.synopsis || ""),
        sceneCount: formattedScenes.length
      });

      setCompletedTasks((prev) => ({
        ...prev,
        "idea:Concept & Idea": true,
        "idea:Story & Script": true
      }));

      onApplyGeneratedStory(
        formattedScenes,
        false,
        String(data.title || ""),
        String(data.synopsis || ""),
        "auto"
      );
    } catch (err: any) {
      setGenError(err?.message || "មានបញ្ហាក្នុងការតភ្ជាប់ AI Storyline");
    } finally {
      setIsGenerating(false);
    }
  };

  const copyText = async (key: string, text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(key);
      onShowToast?.(`បានចម្លង ${label} រួចរាល់!`);
      setTimeout(() => setCopiedId((prev) => (prev === key ? null : prev)), 2000);
    } catch {
      onShowToast?.("មិនអាចចម្លងទៅ Clipboard បានទេ");
    }
  };

  const buildDistributionCaption = () => {
    const headline =
      distTopic.trim() ||
      project.title?.trim() ||
      "From Simple Idea to Cinematic AI Video Storytelling";
    const summary =
      project.synopsis?.trim() ||
      "Built step-by-step from scriptwriting, storyboarding, AI scene production, color grading, and neural voice mixing.";
    return `${headline}\n\n${summary}\n\nFormat: ${selectedPlatformSpec.name} (${selectedPlatformSpec.ratio} · ${selectedPlatformSpec.resolution})\nProduced with ${brandConfig.brandName || "J.K StudioAi"}\n\n${selectedPlatformSpec.defaultTags.join(" ")} ${ALL_CAMPAIGN_HASHTAGS}`;
  };

  const exportProductionSheet = () => {
    const sheet = {
      studio: brandConfig.brandName || "J.K StudioAi",
      exportedAt: new Date().toISOString(),
      creatorTrack: selectedTrack,
      projectTitle: project.title || "Untitled Production",
      scenesInProject: project.scenes.length,
      timelineClips: timelineClipCount,
      distributionTarget: {
        platform: selectedPlatformSpec.name,
        ratio: selectedPlatformSpec.ratio,
        resolution: selectedPlatformSpec.resolution,
        topic: distTopic.trim() || undefined
      },
      stages: WORKFLOW_STAGES.map((st) => ({
        stage: `${st.num} ${st.titleEn}`,
        deliverable: st.deliverable,
        tasks: st.tasks.map((task) => ({
          task,
          completed: Boolean(completedTasks[`${st.id}:${task}`])
        }))
      }))
    };

    const blob = new Blob([JSON.stringify(sheet, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `jk-studio-10step-workflow-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onShowToast?.("បានទាញយក Production Sheet (.JSON) 10-Step រួចរាល់!");
  };

  return (
    <div className="space-y-6">
      {/* 1. Hero & Real Idea-to-Story Pipeline Kickoff */}
      <section className="alen-panel rounded-2xl p-5 sm:p-7 border">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 space-y-4">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold text-[var(--studio-accent-cyan)] tracking-wide">
              <span className="inline-flex items-center gap-1.5">
                <Compass className="w-3.5 h-3.5 text-[var(--studio-accent-gold)]" />
                AI Video Storytelling Workflow
              </span>
              <span aria-hidden="true" className="text-[var(--studio-muted)]">·</span>
              <span className="text-[var(--studio-muted)] tabular-nums">
                10 Production Stages · {completedStagesCount} / 10 Completed
              </span>
            </div>

            <h1 className="font-angkor text-2xl sm:text-3xl lg:text-[2.15rem] font-extrabold text-[var(--studio-text)] leading-[1.35] text-balance">
              The Complete AI Filmmaking Workflow: From Simple Idea to Final Cut
            </h1>

            <p className="text-sm sm:text-base text-[var(--studio-muted)] leading-relaxed max-w-2xl">
              បំប្លែងគំនិតសាមញ្ញទៅជាវីដេអូភាពយន្តប្រកបដោយគុណភាពវិជ្ជាជីវៈ ចាប់ពីការសរសេរស្គ្រីប AI Storyboard ការបង្កើតឈុតឆាក សំឡេងពហុតួអង្គ ការកាត់ត កែពណ៌ VFX និងការចែកចាយលើ YouTube, Reels និង Pinterest។
            </p>

            {/* Real Idea-to-Script Kickoff Form (initializes empty) */}
            <form
              onSubmit={handleGenerateFromIdea}
              className="studio-surface rounded-xl p-4 border space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="workflow-idea-input"
                  className="text-xs font-bold text-[var(--studio-accent-gold)] flex items-center gap-1.5"
                >
                  <Clapperboard className="w-3.5 h-3.5" />
                  ចាប់ផ្តើមដំណាក់កាល 01 — បំប្លែងគំនិតរបស់អ្នកទៅជាស្គ្រីប AI ពិត
                </label>
                <span className="text-[11px] text-[var(--studio-muted)] tabular-nums">
                  {project.scenes.length} ឈុត · {timelineClipCount} Clips
                </span>
              </div>

              <textarea
                id="workflow-idea-input"
                rows={2}
                value={ideaPrompt}
                onChange={(e) => setIdeaPrompt(e.target.value)}
                placeholder="វាយគំនិតវីដេអូ ឬប្រធានបទរបស់អ្នកនៅទីនេះ (ឧ. វីដេអូរឿងខ្លីអំពីស្ថាបត្យករខ្មែរសម័យថ្មី, YouTube storytelling, ឬ Pinterest product story)..."
                className="w-full studio-input rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-400/50 resize-y"
              />

              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label="Story Genre"
                    value={ideaGenre}
                    onChange={(e) => setIdeaGenre(e.target.value)}
                    className="studio-input rounded-lg border px-2.5 py-1.5 text-xs font-semibold"
                  >
                    <option value="cinematic drama">Cinematic Drama / Film</option>
                    <option value="youtube documentary storytelling">YouTube Storytelling</option>
                    <option value="short-form viral marketing">Short-Form &amp; Pinterest Marketing</option>
                    <option value="sci-fi future mystery">Sci-Fi &amp; Future Mystery</option>
                    <option value="khmer historical epic">Khmer Cultural &amp; Historical</option>
                  </select>

                  <select
                    aria-label="Story Tone"
                    value={ideaTone}
                    onChange={(e) => setIdeaTone(e.target.value)}
                    className="studio-input rounded-lg border px-2.5 py-1.5 text-xs font-semibold"
                  >
                    <option value="engaging cinematic storytelling">Cinematic &amp; Engaging</option>
                    <option value="fast-paced creator hook">Fast-Paced Creator Hook</option>
                    <option value="inspiring emotional narrative">Emotional &amp; Inspiring</option>
                    <option value="persuasive brand spotlight">Clear Marketing Narrative</option>
                  </select>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onSwitchTab("prompt_video")}
                    className="px-3 py-2 rounded-lg border studio-surface-2 text-xs font-bold text-[var(--studio-text)] hover:border-cyan-400/60 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    បង្កើតវីដេអូផ្ទាល់
                  </button>
                  <button
                    type="submit"
                    disabled={isGenerating}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-gradient-to-r from-cyan-400 to-amber-400 text-slate-950 text-xs font-extrabold shadow-sm hover:opacity-95 disabled:opacity-60 transition-opacity cursor-pointer whitespace-nowrap"
                  >
                    {isGenerating ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        កំពុងសរសេរស្គ្រីប...
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-3.5 h-3.5" />
                        បង្កើតស្គ្រីប &amp; ចាប់ផ្តើម
                      </>
                    )}
                  </button>
                </div>
              </div>

              {genError && (
                <p className="text-xs font-semibold text-rose-400 pt-1">{genError}</p>
              )}

              {generatedPreview && (
                <div className="studio-surface-2 rounded-lg p-3 border text-xs flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-bold text-[var(--studio-accent-cyan)]">
                      {generatedPreview.title}
                    </span>
                    <span className="text-[var(--studio-muted)] ml-2 tabular-nums">
                      ({generatedPreview.sceneCount} ឈុត)
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSwitchTab("storyline")}
                    className="inline-flex items-center gap-1 font-bold text-[var(--studio-accent-gold)] hover:underline cursor-pointer"
                  >
                    បើកក្នុង Storyline <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              )}
            </form>
          </div>

          {/* Right Reference Infographic Sheet Preview (exact attached guide) */}
          <div className="lg:col-span-5">
            <div className="studio-surface rounded-xl border p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[var(--studio-text)]">
                  ផែនទីផលិតកម្មភាពយន្ត ១០ ដំណាក់កាល (Reference Blueprint)
                </span>
                <button
                  type="button"
                  onClick={() => setIsPosterOpen(true)}
                  className="inline-flex items-center gap-1 text-xs font-bold text-[var(--studio-accent-cyan)] hover:underline cursor-pointer whitespace-nowrap"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  ពង្រីកមើលច្បាស់
                </button>
              </div>
              <button
                type="button"
                onClick={() => setIsPosterOpen(true)}
                className="relative w-full h-72 sm:h-80 rounded-lg overflow-hidden border border-[var(--studio-border)] bg-slate-950 block group cursor-pointer"
                title="ចុចដើម្បីពង្រីករូបភាព 10-Step Filmmaking Workflow"
              >
                <img
                  src="/assets/aistudio/image_4cf53cb2.png"
                  alt="The Complete Digital Filmmaking Workflow Explained: Steps 01 to 10"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-top transition-transform duration-300 group-hover:scale-[1.02]"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/95 via-slate-950/60 to-transparent p-3 text-left">
                  <div className="text-xs font-bold text-white">
                    Steps 01 – 10 · Essential Tools · Career Tracks
                  </div>
                  <div className="text-[11px] text-slate-300">
                    ចុចដើម្បីបើករូបភាពពេញទំហំ ឬចុចដំណាក់កាលខាងក្រោមដើម្បីដំណើរការ Tools ពិត
                  </div>
                </div>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Creator Role Filter + Overall Production Checklist Progress */}
      <section className="studio-surface rounded-2xl p-4 border flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Creator Focus">
          {CREATOR_TRACKS.map((track) => {
            const active = selectedTrack === track.id;
            return (
              <button
                key={track.id}
                type="button"
                onClick={() => setSelectedTrack(track.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer border whitespace-nowrap ${
                  active
                    ? "bg-gradient-to-r from-cyan-400 to-amber-400 text-slate-950 border-amber-300"
                    : "studio-input text-[var(--studio-muted)] hover:text-[var(--studio-text)]"
                }`}
              >
                {track.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span className="text-[var(--studio-muted)] font-semibold tabular-nums">
            Checklist Progress:{" "}
            <strong className="text-[var(--studio-text)]">
              {completedChecklistCount} / {totalChecklistCount}
            </strong>{" "}
            tasks
          </span>
          <button
            type="button"
            onClick={exportProductionSheet}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border studio-surface-2 font-bold text-[var(--studio-accent-cyan)] hover:border-cyan-400/60 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Export Sheet (.JSON)
          </button>
          {completedChecklistCount > 0 && (
            <button
              type="button"
              onClick={resetProgress}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border studio-input text-[var(--studio-muted)] hover:text-[var(--studio-text)] font-semibold cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
          )}
        </div>
      </section>

      {/* 3. Interactive 10-Stage Digital Filmmaking Pipeline (Rail + Workspace Inspector) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Stage Rail: 01 -> 10 */}
        <div className="lg:col-span-5 studio-surface rounded-2xl border p-3 space-y-1.5">
          <div className="px-2 py-1 flex items-center justify-between text-xs text-[var(--studio-muted)] font-semibold">
            <span>01 – 10 Production Pipeline</span>
            <span>{CREATOR_TRACKS.find((t) => t.id === selectedTrack)?.subtitle}</span>
          </div>

          {WORKFLOW_STAGES.map((stage) => {
            const Icon = stage.icon;
            const isSelected = stage.id === activeStage.id;
            const doneCount = stage.tasks.filter((t) =>
              Boolean(completedTasks[`${stage.id}:${t}`])
            ).length;
            const stageComplete = doneCount === stage.tasks.length;
            const trackMatches =
              selectedTrack === "all" || stage.recommendedFor.includes(selectedTrack);

            return (
              <button
                key={stage.id}
                type="button"
                onClick={() => setActiveStageId(stage.id)}
                className={`w-full text-left rounded-xl px-3 py-2.5 border transition-all flex items-center gap-3 cursor-pointer ${
                  isSelected
                    ? "studio-surface-2 border-[var(--studio-accent-cyan)] shadow-sm"
                    : "border-transparent hover:border-[var(--studio-border)]"
                } ${!trackMatches ? "opacity-55" : ""}`}
              >
                <span
                  className={`w-8 h-8 rounded-lg border flex items-center justify-center text-xs font-extrabold tabular-nums shrink-0 ${
                    stageComplete
                      ? "bg-emerald-500/20 border-emerald-400/60 text-emerald-300"
                      : isSelected
                      ? "bg-gradient-to-br from-cyan-400 to-amber-400 text-slate-950 border-amber-300"
                      : "studio-input text-[var(--studio-accent-cyan)]"
                  }`}
                >
                  {stageComplete ? <Check className="w-4 h-4" /> : stage.num}
                </span>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-sm text-[var(--studio-text)] truncate">
                      {stage.titleEn}
                    </span>
                    <span className="text-[11px] font-semibold text-[var(--studio-muted)] tabular-nums shrink-0">
                      {doneCount}/{stage.tasks.length}
                    </span>
                  </div>
                  <div className="text-xs text-[var(--studio-muted)] truncate">
                    {stage.titleKh}
                  </div>
                </div>

                <Icon className="w-4 h-4 text-[var(--studio-accent-gold)] shrink-0" />
              </button>
            );
          })}
        </div>

        {/* Right Active Stage Workspace */}
        <div className="lg:col-span-7 space-y-5">
          <div className="alen-panel rounded-2xl border p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--studio-border)] pb-4">
              <div className="space-y-1">
                <div className="text-xs font-bold text-[var(--studio-accent-cyan)] tabular-nums">
                  Stage {activeStage.num} · {activeStage.titleKh}
                </div>
                <h2 className="font-angkor text-xl sm:text-2xl font-extrabold text-[var(--studio-text)]">
                  {activeStage.num}. {activeStage.titleEn}
                </h2>
                <p className="text-sm text-[var(--studio-muted)] leading-relaxed">
                  {activeStage.summary}
                </p>
              </div>

              <button
                type="button"
                onClick={() => toggleAllStageTasks(activeStage)}
                className="px-3 py-1.5 rounded-lg border studio-surface-2 text-xs font-bold text-[var(--studio-accent-gold)] hover:border-amber-300/70 cursor-pointer whitespace-nowrap shrink-0"
              >
                {activeStage.tasks.every((t) => Boolean(completedTasks[`${activeStage.id}:${t}`]))
                  ? "ដកធីកទាំងអស់"
                  : "ធីកបញ្ចប់ដំណាក់កាល"}
              </button>
            </div>

            {/* Interactive Checklist Sub-Steps */}
            <div className="space-y-2.5">
              <div className="text-xs font-bold text-[var(--studio-muted)] uppercase tracking-wider">
                Production Steps Checklist
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {activeStage.tasks.map((task) => {
                  const checked = Boolean(completedTasks[`${activeStage.id}:${task}`]);
                  return (
                    <button
                      key={task}
                      type="button"
                      onClick={() => toggleTask(activeStage.id, task)}
                      className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border text-left text-xs font-bold transition-all cursor-pointer ${
                        checked
                          ? "studio-surface-2 border-emerald-400/50 text-[var(--studio-text)]"
                          : "studio-input border-[var(--studio-border)] text-[var(--studio-muted)] hover:text-[var(--studio-text)]"
                      }`}
                    >
                      <span
                        className={`w-4 h-4 rounded flex items-center justify-center border shrink-0 ${
                          checked
                            ? "bg-emerald-500 border-emerald-400 text-slate-950"
                            : "border-[var(--studio-border)]"
                        }`}
                      >
                        {checked && <Check className="w-3 h-3" />}
                      </span>
                      <span>{task}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Stage Output Deliverable */}
            <div className="studio-surface rounded-xl p-3.5 border flex items-start gap-2.5 text-xs">
              <Film className="w-4 h-4 text-[var(--studio-accent-cyan)] shrink-0 mt-0.5" />
              <div>
                <span className="font-bold text-[var(--studio-text)]">Stage Deliverable: </span>
                <span className="text-[var(--studio-muted)]">{activeStage.deliverable}</span>
              </div>
            </div>

            {/* Direct Launch Real Studio Tools for this Stage */}
            <div className="space-y-2.5">
              <div className="text-xs font-bold text-[var(--studio-muted)] uppercase tracking-wider">
                Launch Built-in AI Tools for Stage {activeStage.num}
              </div>
              <div className="flex flex-wrap gap-2.5">
                {activeStage.tools.map((tool, idx) => (
                  <button
                    key={`${activeStage.id}-${tool.tab}-${idx}`}
                    type="button"
                    onClick={() => onSwitchTab(tool.tab)}
                    className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                      idx === 0
                        ? "bg-gradient-to-r from-cyan-400 to-amber-400 text-slate-950 shadow-sm hover:opacity-95"
                        : "studio-surface-2 border border-[var(--studio-border)] text-[var(--studio-text)] hover:border-cyan-400/60"
                    }`}
                  >
                    <span>{tool.label}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* 4. Stage 10 Platform Spec & Social Marketing Kit (YouTube, Reels, Pinterest Marketing) */}
          <div className="studio-surface rounded-2xl border p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-angkor text-base sm:text-lg font-bold text-[var(--studio-text)]">
                  10. Platform Export Specs &amp; Social Marketing Kit
                </h3>
                <p className="text-xs text-[var(--studio-muted)]">
                  រៀបចំទម្រង់វីដេអូ និង Caption + Hashtags សម្រាប់ YouTube, TikTok/Reels, Pinterest Marketing និង Facebook
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {PLATFORM_SPECS.map((spec) => (
                <button
                  key={spec.id}
                  type="button"
                  onClick={() => setActivePlatform(spec.id)}
                  className={`px-3 py-2 rounded-xl border text-left text-xs transition-all cursor-pointer ${
                    activePlatform === spec.id
                      ? "studio-surface-2 border-[var(--studio-accent-cyan)] font-extrabold text-[var(--studio-text)]"
                      : "studio-input text-[var(--studio-muted)] hover:text-[var(--studio-text)] font-semibold"
                  }`}
                >
                  <div className="truncate">{spec.name}</div>
                  <div className="text-[11px] text-[var(--studio-accent-gold)] mt-0.5">
                    {spec.ratio}
                  </div>
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
              <div className="studio-input rounded-lg p-3 border">
                <div className="text-[var(--studio-muted)]">Resolution</div>
                <div className="font-bold text-[var(--studio-text)] mt-0.5 tabular-nums">
                  {selectedPlatformSpec.resolution}
                </div>
              </div>
              <div className="studio-input rounded-lg p-3 border">
                <div className="text-[var(--studio-muted)]">Target Pacing</div>
                <div className="font-bold text-[var(--studio-text)] mt-0.5 tabular-nums">
                  {selectedPlatformSpec.idealLength}
                </div>
              </div>
              <div className="studio-input rounded-lg p-3 border">
                <div className="text-[var(--studio-muted)]">Retention Hook</div>
                <div className="font-bold text-[var(--studio-text)] mt-0.5">
                  {selectedPlatformSpec.hookRule}
                </div>
              </div>
            </div>

            <div className="space-y-2.5">
              <input
                type="text"
                value={distTopic}
                onChange={(e) => setDistTopic(e.target.value)}
                placeholder="ចំណងជើងវីដេអូ ឬប្រធានបទសម្រាប់ផ្សព្វផ្សាយ (ទទេតាមលំនាំដើម)..."
                aria-label="Campaign video title"
                className="w-full studio-input rounded-lg border px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-cyan-400/50"
              />

              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] text-[var(--studio-muted)] truncate max-w-md">
                  {ALL_CAMPAIGN_HASHTAGS}
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      copyText("hashtags", ALL_CAMPAIGN_HASHTAGS, "Hashtag Pack")
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border studio-surface-2 text-xs font-bold text-[var(--studio-text)] hover:border-cyan-400/60 cursor-pointer whitespace-nowrap"
                  >
                    {copiedId === "hashtags" ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5 text-[var(--studio-accent-cyan)]" />
                    )}
                    Copy Hashtags
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      copyText("caption", buildDistributionCaption(), "Campaign Caption")
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-cyan-400 to-amber-400 text-slate-950 text-xs font-extrabold cursor-pointer whitespace-nowrap"
                  >
                    {copiedId === "caption" ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    Copy Full Post Kit
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Essential Tools Matrix: Traditional Pro Tools -> Built-in J.K StudioAi Workspaces */}
      <section className="studio-surface rounded-2xl border p-5 space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="font-angkor text-lg sm:text-xl font-bold text-[var(--studio-text)]">
              Essential Filmmaking Tools — Built Inside {brandConfig.brandName || "J.K StudioAi"}
            </h2>
            <p className="text-xs text-[var(--studio-muted)]">
              ចុចលើឧបករណ៍ណាមួយដើម្បីបើកស្ទូឌីយោផលិតកម្ម AI ដោយផ្ទាល់ មិនចាំបាច់ដំឡើងកម្មវិធីខាងក្រៅ
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {ESSENTIAL_TOOL_MAPPINGS.map((item) => (
            <button
              key={item.industryTool}
              type="button"
              onClick={() => onSwitchTab(item.tab)}
              className="studio-input rounded-xl border p-4 text-left hover:border-[var(--studio-accent-cyan)] transition-all group cursor-pointer flex flex-col justify-between gap-3"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-[var(--studio-muted)]">
                  <span>{item.category}</span>
                  <span>Replaces {item.industryTool}</span>
                </div>
                <div className="text-sm font-extrabold text-[var(--studio-accent-cyan)] group-hover:text-[var(--studio-accent-gold)] transition-colors flex items-center justify-between gap-2">
                  <span>{item.studioEngine}</span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                </div>
                <p className="text-xs text-[var(--studio-muted)] leading-relaxed">
                  {item.capability}
                </p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* 6. Tips for Success & Creator Roles */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="studio-surface rounded-2xl border p-5 space-y-3">
          <h3 className="font-angkor text-base sm:text-lg font-bold text-[var(--studio-text)]">
            Tips for AI Video Success
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {SUCCESS_PRINCIPLES.map((tip) => {
              const Icon = tip.icon;
              return (
                <div
                  key={tip.title}
                  className="studio-input rounded-xl border p-3 flex items-start gap-2.5"
                >
                  <Icon className="w-4 h-4 text-[var(--studio-accent-gold)] shrink-0 mt-0.5" />
                  <div>
                    <div className="text-xs font-bold text-[var(--studio-text)]">{tip.title}</div>
                    <div className="text-[11px] text-[var(--studio-muted)]">{tip.khmer}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="studio-surface rounded-2xl border p-5 space-y-3">
          <h3 className="font-angkor text-base sm:text-lg font-bold text-[var(--studio-text)]">
            Creator &amp; Career Tracks
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {CREATOR_ROLES.map((item) => (
              <button
                key={item.role}
                type="button"
                onClick={() => onSwitchTab(item.tab)}
                className="studio-input rounded-xl border p-3 text-left hover:border-[var(--studio-accent-cyan)] transition-colors cursor-pointer flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[var(--studio-accent-cyan)]">
                    {item.role}
                  </div>
                  <div className="text-[11px] text-[var(--studio-muted)] truncate">
                    {item.focus}
                  </div>
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-[var(--studio-accent-gold)] shrink-0" />
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Fullscreen Infographic Poster Lightbox */}
      {isPosterOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Complete Digital Filmmaking Workflow Blueprint"
        >
          <div className="relative max-w-3xl w-full max-h-[92vh] studio-surface rounded-2xl border overflow-hidden flex flex-col">
            <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--studio-border)]">
              <span className="text-xs font-bold text-[var(--studio-text)]">
                The Complete Digital Filmmaking Workflow Explained (Steps 01 – 10)
              </span>
              <button
                type="button"
                onClick={() => setIsPosterOpen(false)}
                className="p-1.5 rounded-lg studio-surface-2 border text-[var(--studio-text)] hover:border-cyan-400/60 cursor-pointer"
                aria-label="Close blueprint viewer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-auto p-3 bg-slate-950 flex justify-center">
              <img
                src="/assets/aistudio/image_4cf53cb2.png"
                alt="The Complete Digital Filmmaking Workflow Explained Full View"
                referrerPolicy="no-referrer"
                className="max-w-full h-auto rounded-lg"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
