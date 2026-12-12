export interface Character {
  id: string;
  name: string;
  khmerName: string;
  role: string;
  voiceShortName: string;
  defaultRate: string;
  defaultPitch: string;
  description: string;
  gender: "Female" | "Male";
  badgeColor: string;
}

export type FluxVideoStyle = "flux_infinity" | "alen_holo" | "angkor_gold" | "cyber_neon";

export type CinemaFormat = "anamorphic_239" | "widescreen_169" | "vertical_916";

export type EraRealmId =
  | "auto"
  | "ancient_khmer"
  | "celestial_heaven"
  | "chinese_palace"
  | "alen_future"
  | "nightclub_edm"
  | "modern_urban";

export type PromptMusicStyle =
  | "club_funky_house"
  | "edm_festival"
  | "hiphop_trap"
  | "synthwave_cyber"
  | "khmer_classical_epic"
  | "celestial_ambient";

export type PromptAudioMode = "auto" | "music_only" | "music_plus_vocal";

export type PromptShotAction =
  | "club_dance"
  | "sprint_run"
  | "stage_vibe"
  | "dj_hype"
  | "martial_action"
  | "slow_motion_pose"
  | "crowd_jump";

export type PromptCameraStyle =
  | "beat_pump_zoom"
  | "handheld_club_shake"
  | "tracking_run_pan"
  | "stage_wide_sweeps"
  | "close_up_glamour";

export interface PromptVideoShot {
  id: string;
  durationSec: number;
  action: PromptShotAction;
  cameraStyle: PromptCameraStyle;
  lightingHue: "violet_cyan" | "crimson_orange" | "emerald_laser" | "golden_strobe";
  leadCharacterId: string;
  dancerCount: 1 | 2 | 3;
  captionKhmer?: string;
  visualPromptEn: string;
}

export interface PromptVideoPlan {
  prompt: string;
  titleKhmer: string;
  eraRealm: Exclude<EraRealmId, "auto">;
  musicStyle: PromptMusicStyle;
  bpm: number;
  audioMode: "music_only" | "music_plus_vocal";
  narrationTextKhmer?: string;
  castCharacterIds: string[];
  environmentFX: {
    lasers: boolean;
    strobes: boolean;
    clubStage: boolean;
    crowdSilhouettes: boolean;
    djBooth: boolean;
    confetti: boolean;
    speedLines: boolean;
  };
  palette: {
    primaryHex: string;
    secondaryHex: string;
    strobeHex: string;
  };
  directorSummaryKhmer: string;
  shots: PromptVideoShot[];
  _aiMeta?: AiExecutionMeta;
}

export type ActingGesture =
  | "sampeah_bow"
  | "martial_sword"
  | "hand_to_heart"
  | "jade_fan_poise"
  | "celestial_blessing"
  | "imperial_command";

export type AuthenticProp =
  | "lotus_offering"
  | "royal_sword"
  | "jade_flute_scroll"
  | "palace_lantern"
  | "sacred_incense"
  | "none";

export interface CharacterIdentityProfile {
  characterId: string;
  faceLockCode: string;
  customPortraitUrl?: string;
  eraCostume: Exclude<EraRealmId, "auto">;
  facialTraits: string;
  costumeSummaryKhmer: string;
  signatureProp: AuthenticProp;
}

export interface SceneVideoChoreography {
  cameraMotion: "dolly_in" | "orbit_pan" | "drift_up" | "pulse_zoom";
  lightingMood: "bioluminescent_cyan" | "angkor_gold" | "plasma_violet" | "solar_flare";
  particleStyle: "cosmic_spores" | "gold_embers" | "quantum_grid" | "aurora_waves";
  motionIntensity: number;
  auraColor: string;
  directorNoteKhmer: string;
  fluxPrompt: string;
  eraRealm?: Exclude<EraRealmId, "auto">;
  countryCulture?: string;
  religionOrMythology?: string;
  actingGesture?: ActingGesture;
  facialExpression?:
    | "serene_noble"
    | "fierce_heroic"
    | "sorrowful_tender"
    | "wise_mystical"
    | "radiant_joy";
  authenticProp?: AuthenticProp;
  costumeNoteKhmer?: string;
  architectureNoteKhmer?: string;
  transitionStyle?: "dust_dissolve" | "light_sweep" | "cross_fade" | "golden_petal";
  shotFraming?: "medium_closeup" | "wide_palace" | "hero_low_angle" | "dramatic_over_shoulder";
  subtitleHighlightWord?: string;
  _aiMeta?: AiExecutionMeta;
}

export interface Scene {
  id: string;
  characterId: string;
  emotion: string;
  text: string;
  rate?: string;
  pitch?: string;
  audioUrl?: string;
  audioBlob?: Blob;
  duration?: number;
  isGenerating?: boolean;
  videoUrl?: string;
  videoBlob?: Blob;
  isGeneratingVideo?: boolean;
  videoDirectorNote?: string;
  videoChoreography?: SceneVideoChoreography;
  videoStyle?: FluxVideoStyle;
  dubbingSyncStatus?: "synced" | "needs_rerecord";
  recommendedCharacterId?: string;
  recommendedEmotion?: string;
  dubbingAlertKhmer?: string;
  syncedEmotionSnapshot?: string;
  syncedTextSnapshot?: string;
  syncedCharacterSnapshot?: string;
}

export interface StoryProject {
  id: string;
  title: string;
  synopsis: string;
  scenes: Scene[];
  eraRealm?: EraRealmId;
  characterBible?: Record<string, CharacterIdentityProfile>;
  fullMovieUrl?: string;
  fullMovieDuration?: number;
  createdAt: number;
  updatedAt: number;
}

export type StudioTab =
  | "workflow_guide"
  | "gtpc_catalog"
  | "downloader"
  | "ajika_studio"
  | "cinema_ai"
  | "three_stage"
  | "live_voice"
  | "chik_along"
  | "prompt_video"
  | "storyline"
  | "batch_import"
  | "translate"
  | "generator"
  | "cinema_8k"
  | "single_voice"
  | "characters";

export type StudioPresetId = "cinematic" | "broadcast" | "capcut" | "natural" | "bypass";

export interface StudioMasterPreset {
  id: StudioPresetId;
  name: string;
  khmerName: string;
  description: string;
  warmthGain: number;
  clarityGain: number;
  airGain: number;
  compressionThreshold: number;
  compressionRatio: number;
}

export interface SubtitleCue {
  index: number;
  startTime: number;
  endTime: number;
  characterName: string;
  text: string;
}

export interface BrandConfig {
  brandName: string;
  copyrightNotice: string;
  logoUrl?: string;
  logoPosition: "top-left" | "top-right" | "bottom-left" | "bottom-right" | "center";
  logoScale: number;
  logoOpacity: number;
  showWatermark: boolean;
  badgeStyle: "gold" | "film" | "minimal" | "modern";
}

export type CinemaFilterId =
  | "kodak_35mm"
  | "vintage_khmer"
  | "teal_orange"
  | "golden_hour"
  | "film_noir"
  | "cyberpunk"
  | "pure_8k";

export interface CinemaFilter {
  id: CinemaFilterId;
  name: string;
  khmerName: string;
  description: string;
  cssFilter: string;
  grainIntensity: number;
  vignette: number;
  canvasFilter: string;
}

export type ResolutionPresetId = "8k_uhd" | "8k_vertical" | "4k_uhd" | "4k_vertical" | "1080p";

export interface ResolutionPreset {
  id: ResolutionPresetId;
  name: string;
  width: number;
  height: number;
  aspectRatio: string;
  is8K: boolean;
  description: string;
}

export type TextMotionPreset =
  | "none"
  | "fade_pop"
  | "slide_up"
  | "typewriter"
  | "neon_pulse"
  | "zoom_bounce"
  | "karaoke_glow";

export type TextFontFamily = "angkor" | "khmer_sans" | "orbitron";

export type TextBgBoxStyle = "none" | "pill_dark" | "neon_glass" | "gold_banner";

export type StickerMotionPreset = "none" | "float" | "pulse" | "spin_slow";

export type VisualizerPresetId =
  | "neon_mesh_ring"
  | "angkor_wat_ring"
  | "neon_heritage_wave"
  | "pulse_360_circle"
  | "particle_orb";

export type AmbientLoopMode = "none" | "clip" | "fill_timeline";

export type TrackId = "video" | "visualizer" | "audio" | "music" | "text" | "sticker" | "effect";

export interface TrackMetaState {
  hidden: boolean;
  muted: boolean;
  locked: boolean;
}

export interface TimelineClip {
  id: string;
  trackId: TrackId;
  name: string;
  startTime: number;
  duration: number;
  color: string;
  mediaUrl?: string;
  mediaType: "video" | "audio" | "image" | "text";
  sceneId?: string;
  characterId?: string;
  text?: string;
  volume?: number;
  speed?: number;
  opacity?: number;
  scale?: number;
  x?: number;
  y?: number;
  rotation?: number;
  muted?: boolean;
  locked?: boolean;
  filterId?: string;
  effectId?: string;
  fxIntensity?: number;
  transition?: "cut" | "dissolve" | "cyber_flash" | "gold_warp";
  textMotion?: TextMotionPreset;
  fontFamily?: TextFontFamily;
  fontSize?: number;
  textColor?: string;
  strokeColor?: string;
  bgBoxStyle?: TextBgBoxStyle;
  textAlign?: "left" | "center" | "right";
  stickerMotion?: StickerMotionPreset;
  visualizerPresetId?: VisualizerPresetId;
  visualizerColor?: string;
  visualizerSecondaryColor?: string;
  loop?: boolean;
  loopMode?: AmbientLoopMode;
  autoDuck?: boolean;
  fadeIn?: number;
  fadeOut?: number;
}

export interface MediaAsset {
  id: string;
  name: string;
  type: "video" | "audio" | "image";
  category?: "voice" | "ambient_music" | "sfx";
  mood?: string;
  url: string;
  duration?: number;
  thumbnail?: string;
  size?: string;
}

export type TalkingObjectEmotion =
  | "excited"
  | "surprised"
  | "happy"
  | "grumpy"
  | "dramatic"
  | "chill";

export interface TalkingObjectAnalysis {
  objectNameKhmer: string;
  emotion: TalkingObjectEmotion;
  eyeCenterX: number; // 0..1
  eyeCenterY: number; // 0..1
  eyeScale: number; // 0.1..0.5 (width fraction of image)
  mouthCenterX: number; // 0..1
  mouthCenterY: number; // 0..1
  mouthScale: number; // 0.08..0.4
  objectBounds: {
    x: number;
    y: number;
    w: number;
    h: number;
  };
  eyebrowColor: string;
  mouthRimColor: string;
  irisColor: string;
  suggestedDialogueKhmer: string;
  suggestedVoiceCharacterId: string;
  _aiMeta?: AiExecutionMeta;
}

export type LocalAiVideoModel = "wan21_i2v" | "wan21_t2v" | "hunyuan_video";

export type LipSyncEngineId = "liveportrait" | "sadtalker" | "wav2lip";

export type LocalTtsEngineId = "f5_tts" | "xtts_v2" | "khmer_neural_fallback";

export type CinemaEmotionMode = "normal" | "excited" | "crying" | "heroic" | "whisper";

export interface RealAudioTrackLayer {
  id: string;
  name: string;
  sourceType: "upload" | "mic";
  blob: Blob;
  url: string;
  durationSec: number;
  volume: number; // 0..1.5
  offsetSec: number;
  loop: boolean;
  enabled: boolean;
}

export interface LocalAiEndpointsConfig {
  comfyUrl: string;
  f5TtsUrl: string;
  xttsUrl: string;
}

export type AiEngineId =
  | "auto"
  | "seedance-2.5"
  | "kling-4.0"
  | "hailuo-2.3"
  | "claude-haiku-5-5"
  | "gemini-3.1-pro"
  | "gemini-3.1-flash-image"
  | "kling-v3-standard-image-to-video"
  | "minimax-h3-max-image-to-video"
  | "minimax-m3.1-flash"
  | "claude-opus-5-5";

export type AiTaskKind =
  | "story"
  | "translate"
  | "batch_story"
  | "humanize"
  | "video_plan"
  | "vision_rig"
  | "scene_direct"
  | "image_to_video"
  | "hybrid_scene_replace"
  | "director_storyboard"
  | "ajika_breakdown"
  | "auto_sync_dubbing"
  | "agent_chat"
  | "agent_code";

export type StudioThemeId =
  | "alen_dark"
  | "midnight_cyan"
  | "angkor_gold"
  | "daylight_studio";

export type HybridCinemaAspect = "21:9" | "16:9" | "9:16";
export type CinemaResolutionTarget = "4K" | "1080p" | "720p";
export type HybridLightingPreset =
  | "golden_cinema"
  | "neon_shanghai"
  | "angkor_mist"
  | "crimson_thriller"
  | "moonlit_sword";

export interface HybridFilmDirectionPlan {
  titleKhmer: string;
  sceneReplacementSummaryKhmer: string;
  eraRealm: Exclude<EraRealmId, "auto">;
  lightingGrade: {
    filterCss: string;
    tintHex: string;
    rimLightHex: string;
    contrastBoost: number;
    fogOpacity: number;
    particleMode: "rain" | "embers" | "dust" | "lasers" | "petals";
  };
  costumeAdaptationKhmer: string;
  cameraTrackingStyle: "steadicam_orbit" | "dolly_push" | "anamorphic_pan" | "crane_reveal";
  actingPreservationNoteKhmer: string;
  vfxLayerPromptEn: string;
  _aiMeta?: AiExecutionMeta;
}

export interface DirectorShotCard {
  id: string;
  shotNumber: number;
  shotSize: "ECU" | "MCU" | "CU" | "WS" | "TRACK";
  cameraLanguage: string;
  lightingSetup: string;
  characterId: string;
  microExpressionCue: string;
  bodyMovementCue: string;
  costumeConsistencyLock: string;
  durationSec: number;
  dialogueOrActionKhmer: string;
  renderPromptEn: string;
  approved: boolean;
}

export interface DirectorStoryboardPlan {
  titleKhmer: string;
  synopsisKhmer: string;
  eraRealm: Exclude<EraRealmId, "auto">;
  aspectRatio: HybridCinemaAspect;
  resolution: CinemaResolutionTarget;
  totalDurationSec: number;
  styleNotesKhmer: string;
  consistencyBibleSummaryKhmer: string;
  shots: DirectorShotCard[];
  _aiMeta?: AiExecutionMeta;
}

export type AgentRoleId =
  | "orchestrator"
  | "script_agent"
  | "cinema_agent"
  | "vision_agent"
  | "audio_agent"
  | "code_architect";

export interface AgentCodePatch {
  id: string;
  targetFile: string;
  descriptionKhmer: string;
  searchBlock: string;
  replaceBlock: string;
  applied?: boolean;
  rolledBack?: boolean;
  backupId?: string;
  errorMsg?: string;
}

export interface AgentAppAction {
  type:
    | "switch_tab"
    | "set_ai_engine"
    | "generate_story"
    | "add_scene"
    | "update_brand"
    | "set_theme";
  summaryKhmer: string;
  payload: Record<string, any>;
}

export interface AiExecutionMeta {
  requestedEngine?: string;
  resolvedEngine?: string;
  liveBackendModel?: string;
  providerMode?: string;
  latencyMs?: number;
}

export interface AiLiveDiagnosticResult {
  engineId: AiEngineId;
  name: string;
  ok: boolean;
  latencyMs: number;
  resolvedEngine: string;
  liveBackendModel: string;
  providerMode?: string;
  sampleReplyKhmer: string;
  error?: string;
}

export interface ThreeStageAIPlan {
  stageId: "angkor_sanctuary" | "celestial_sky_arch" | "cyber_cinema_rig";
  finishId: "royal_gold" | "sacred_jade" | "cyber_titanium";
  moodId: "golden_dawn" | "neon_midnight" | "celestial_cyan";
  cameraPreset: "hero" | "closeup" | "aerial" | "low_cinema";
  explodeTarget: number;
  motionSpeed: number;
  directorNoteKhmer: string;
  _aiMeta?: AiExecutionMeta;
}

export interface AgentChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  timestamp: number;
  activeAgent?: {
    id: AgentRoleId;
    name: string;
    engine: string;
  };
  resolvedEngine?: string;
  liveBackendModel?: string;
  providerMode?: string;
  latencyMs?: number;
  appActions?: AgentAppAction[];
  proposedCodePatches?: AgentCodePatch[];
  executedActions?: string[];
}

export type AjikaArtStyle = "realistic" | "anime" | "cartoon" | "cinematic";
export type AjikaOutputLanguage = "km" | "en" | "zh" | "th" | "vi" | "ja" | "ko" | "fr";
export type AjikaQualityMode = "fast" | "high";
export type AjikaLightingMode =
  | "auto"
  | "golden_hour"
  | "neon_night"
  | "misty_dawn"
  | "dramatic_chiaroscuro"
  | "celestial_glow";

export interface AjikaSceneItem {
  id: string;
  sceneNumber: number;
  title: string;
  location: string;
  timeOfDay: string;
  lightingSetup: string;
  compositionFraming: string;
  cameraMovement: "dolly_in" | "pan_left" | "pan_right" | "crane_up" | "handheld_track";
  characterId: string;
  characterNameDisplay: string;
  actionDescription: string;
  narrationVoiceoverText: string;
  durationSec: number;
  paletteHexes: [string, string, string];
  continuitySeedNote: string;
  // Step 2: Keyframe Image
  keyframeUrl?: string;
  // Step 3: Scene AI Video Clip
  clipVideoUrl?: string;
  clipVideoBlob?: Blob;
  // Step 4: Voiceover Audio
  voiceoverAudioUrl?: string;
  voiceoverAudioBlob?: Blob;
  voiceoverDurationSec?: number;
}

export interface AjikaFilmProject {
  title: string;
  logline: string;
  artStyle: AjikaArtStyle;
  outputLanguage: AjikaOutputLanguage;
  eraRealm: Exclude<EraRealmId, "auto">;
  characterContinuityBible: string;
  globalSetConsistencyNote: string;
  scenes: AjikaSceneItem[];
  _aiMeta?: AiExecutionMeta;
}

export type VisualWorldPreset =
  | "auto"
  | "cyberpunk_triangle_tunnel"
  | "trippy_checker_vortex"
  | "digital_delirium_cyborg"
  | "anyma_sphere_stage";

export type Typography3DStyleId =
  | "none"
  | "glass_3d"
  | "metal_3d"
  | "neon_3d"
  | "ice_3d"
  | "wood_3d"
  | "gold_3d"
  | "cartoon_3d"
  | "sand_3d"
  | "fire_3d"
  | "bubble_3d"
  | "stone_3d"
  | "liquid_3d";

export type ThumbnailColorComboId =
  | "auto"
  | "red_yellow"
  | "blue_orange"
  | "purple_gold"
  | "green_white"
  | "black_red"
  | "cyan_black"
  | "pink_purple"
  | "orange_black"
  | "white_red"
  | "gold_black"
  | "blue_white"
  | "yellow_black";

export interface VideoVfxFlags {
  glitchRgb: boolean;
  scanlines: boolean;
  anamorphicBloom: boolean;
  kineticZoomBeat: boolean;
  vhsGrain: boolean;
}




