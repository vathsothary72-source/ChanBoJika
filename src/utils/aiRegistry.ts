import { AgentRoleId, AiEngineId, AiTaskKind } from "../types";

export interface AiEngineProfile {
  id: AiEngineId;
  name: string;
  shortLabel: string;
  provider: string;
  category: "auto" | "reasoning" | "fast" | "vision" | "video";
  khmerRole: string;
  strengths: string;
  accentHex: string;
}

export const AI_ENGINE_PROFILES: AiEngineProfile[] = [
  {
    id: "auto",
    name: "Auto Smart AI",
    shortLabel: "Auto AI",
    provider: "Multi-Agent Router",
    category: "auto",
    khmerRole: "ជ្រើសរើស AI ឆ្លាតវៃស្វ័យប្រវត្តិតាមមុខងារនីមួយៗ",
    strengths: "Auto-routes text, vision, video & code tasks with instant failover",
    accentHex: "#22D3EE"
  },
  {
    id: "seedance-2.5",
    name: "Seedance 2.5 / Jimeng",
    shortLabel: "Seedance 2.5",
    provider: "ByteDance Cinema",
    category: "video",
    khmerRole: "បង្កើតភាពយន្ត 30s-3m ស៊ីជម្រៅ រូបភាព-សំឡេងរស់រវើកដូចកុន",
    strengths: "30s direct & 3-min multi-scene film aesthetics with low AI artifact feel",
    accentHex: "#FBBF24"
  },
  {
    id: "kling-4.0",
    name: "Kling 4.0 / Keling AI",
    shortLabel: "Kling 4.0",
    provider: "Kuaishou Cinema",
    category: "video",
    khmerRole: "សម្តែងទឹកមុខតួអង្គពិត 4K 21:9 និងស្ថិរភាពចលនាលឿន Hybrid",
    strengths: "4K & 21:9 cinema, live-action hybrid stability & complex multi-actor scenes",
    accentHex: "#F43F5E"
  },
  {
    id: "hailuo-2.3",
    name: "Hailuo 2.3 (海螺)",
    shortLabel: "Hailuo 2.3",
    provider: "MiniMax Hailuo",
    category: "video",
    khmerRole: "បញ្ចេញអារម្មណ៍តូចៗលើទឹកមុខ និងលំដាប់ចលនារាងកាយស្មុគស្មាញ",
    strengths: "Micro-facial emotional acting & accurate complex body choreography",
    accentHex: "#EC4899"
  },
  {
    id: "claude-opus-5-5",
    name: "Claude Opus 5.5",
    shortLabel: "Opus 5.5",
    provider: "Anthropic Engine",
    category: "reasoning",
    khmerRole: "មេបញ្ជាការរៀបចំកូដ ស្គ្រីបវែង និងស្ថាបត្យកម្មប្រព័ន្ធ",
    strengths: "Deep screenplay reasoning, complex multi-file coding & orchestration",
    accentHex: "#F59E0B"
  },
  {
    id: "claude-haiku-5-5",
    name: "Claude Haiku 5.5",
    shortLabel: "Haiku 5.5",
    provider: "Anthropic Engine",
    category: "fast",
    khmerRole: "បកប្រែលឿន កែសម្រួលអត្ថបទ និងសន្ទនារហ័ស",
    strengths: "Ultra-fast dialogue humanizing, SRT translation & quick UI edits",
    accentHex: "#38BDF8"
  },
  {
    id: "gemini-3.1-pro",
    name: "Gemini 3.1 Pro",
    shortLabel: "Gemini 3.1 Pro",
    provider: "Google DeepMind",
    category: "reasoning",
    khmerRole: "ដឹកនាំឈុតភាពយន្ត បរិបទប្រវត្តិសាស្ត្រ និង Multimodal",
    strengths: "Cinematic director, era continuity & complex multi-shot planning",
    accentHex: "#818CF8"
  },
  {
    id: "gemini-3.1-flash-image",
    name: "Gemini 3.1 Flash Image",
    shortLabel: "Flash Image",
    provider: "Google DeepMind",
    category: "vision",
    khmerRole: "វិភាគរូបភាព 3D Face Rigging និងសមាសភាពពណ៌",
    strengths: "Visual analysis, talking-object face rigging & costume/lighting lock",
    accentHex: "#34D399"
  },
  {
    id: "kling-v3-standard-image-to-video",
    name: "Kling v3 Standard I2V",
    shortLabel: "Kling v3 I2V",
    provider: "Kling Cinema",
    category: "video",
    khmerRole: "ចលនាភាពយន្តពិត ដើរ ហោះ វាយគ្នា និង Physics រូបភាព",
    strengths: "High-physics image-to-video motion choreography & martial combat",
    accentHex: "#FB7185"
  },
  {
    id: "minimax-h3-max-image-to-video",
    name: "MiniMax H3 Max I2V",
    shortLabel: "MiniMax H3 Max",
    provider: "MiniMax Hailuo",
    category: "video",
    khmerRole: "សម្តែងទឹកមុខតួអង្គ និងចលនាកាមេរ៉ាភាពយន្ត H3 Max",
    strengths: "Expressive character acting, tracking camera & atmospheric motion",
    accentHex: "#F472B6"
  },
  {
    id: "minimax-m3.1-flash",
    name: "MiniMax M3.1 Flash",
    shortLabel: "MiniMax M3.1",
    provider: "MiniMax AI",
    category: "fast",
    khmerRole: "បំបែករឿងភាគធំៗ បែងចែកតួអង្គ និងដឹកនាំ Agent",
    strengths: "High-throughput batch story localization & multi-agent coordination",
    accentHex: "#2DD4BF"
  }
];

export interface AgentTeamMember {
  id: AgentRoleId;
  name: string;
  khmerTitle: string;
  defaultEngine: Exclude<AiEngineId, "auto">;
  specialty: string;
}

export const AI_AGENT_TEAM: AgentTeamMember[] = [
  {
    id: "orchestrator",
    name: "Chief Studio Director",
    khmerTitle: "ប្រធានក្រុម AI ទូទៅ",
    defaultEngine: "gemini-3.1-pro",
    specialty: "សម្របសម្រួលក្រុមការងារ AI ទាំងអស់ និងបញ្ជាមុខងារទូទាំងកម្មវិធី"
  },
  {
    id: "code_architect",
    name: "Code Architect Agent",
    khmerTitle: "វិស្វករកូដ & UI/Backend",
    defaultEngine: "claude-opus-5-5",
    specialty: "អានកូដពិតក្នុង src/ កែចំនុចខ្វះខាត បន្ថែមមុខងារ និងផ្ទៀងផ្ទាត់ TypeScript"
  },
  {
    id: "script_agent",
    name: "Khmer Screenwriter Agent",
    khmerTitle: "អ្នកនិពន្ធ & បកប្រែខ្មែរ",
    defaultEngine: "claude-haiku-5-5",
    specialty: "និពន្ធស្គ្រីបភាពយន្ត បកប្រែអត្ថបទ និងបំបែកឈុតតួអង្គ"
  },
  {
    id: "cinema_agent",
    name: "Director & Cinema Motion Agent",
    khmerTitle: "អ្នកដឹកនាំ Hybrid & Storyboard",
    defaultEngine: "seedance-2.5",
    specialty: "ដឹកនាំប្លង់ Seedance 2.5, Kling 4.0 (4K 21:9), Hailuo 2.3 & Director Storyboard"
  },
  {
    id: "vision_agent",
    name: "Vision & Hybrid VFX Agent",
    khmerTitle: "អ្នកជំនាញ Hybrid Live-Action & 3D",
    defaultEngine: "kling-4.0",
    specialty: "ផ្សំតួអង្គពិតជាមួយផ្ទៃ AI កែពន្លឺ-សម្លៀកបំពាក់ និងចាប់ទីតាំងមុខ 3D"
  },
  {
    id: "audio_agent",
    name: "Sound & Foley Agent",
    khmerTitle: "អ្នកបច្ចេកទេសសំឡេង & ភ្លេង",
    defaultEngine: "minimax-m3.1-flash",
    specialty: "សំយោគសំឡេងខ្មែរ 96kbps ថតមីក្រូហ្វូន និងលាយ Track ភ្លេងផ្ទាល់ខ្លួន"
  }
];

const AI_ENGINE_STORAGE_KEY = "jk_studio_selected_ai_engine_v1";

export function getAiEngineProfile(id: AiEngineId | string): AiEngineProfile {
  return (
    AI_ENGINE_PROFILES.find((p) => p.id === id) || AI_ENGINE_PROFILES[0]
  );
}

export function resolveAutoAiEngine(task: AiTaskKind): Exclude<AiEngineId, "auto"> {
  switch (task) {
    case "story":
    case "batch_story":
      return "claude-opus-5-5";
    case "translate":
    case "humanize":
      return "claude-haiku-5-5";
    case "vision_rig":
    case "scene_direct":
      return "gemini-3.1-flash-image";
    case "video_plan":
      return "gemini-3.1-pro";
    case "director_storyboard":
      return "seedance-2.5";
    case "ajika_breakdown":
    case "auto_sync_dubbing":
      return "gemini-3.1-pro";
    case "hybrid_scene_replace":
      return "kling-4.0";
    case "image_to_video":
      return "kling-v3-standard-image-to-video";
    case "agent_code":
      return "claude-opus-5-5";
    case "agent_chat":
    default:
      return "minimax-m3.1-flash";
  }
}

export function getStoredAiEngine(): AiEngineId {
  try {
    const val = localStorage.getItem(AI_ENGINE_STORAGE_KEY);
    if (val && AI_ENGINE_PROFILES.some((p) => p.id === val)) {
      return val as AiEngineId;
    }
  } catch {
    // ignore storage errors
  }
  return "auto";
}

export function setStoredAiEngine(engine: AiEngineId): void {
  try {
    localStorage.setItem(AI_ENGINE_STORAGE_KEY, engine);
  } catch {
    // ignore storage errors
  }
}
