import {
  AiEngineId,
  AjikaArtStyle,
  AjikaFilmProject,
  AjikaLightingMode,
  AjikaOutputLanguage,
  AjikaQualityMode,
  AjikaSceneItem,
  BrandConfig,
  HybridCinemaAspect
} from "../types";
import { CHARACTERS } from "../data/characters";
import { getCharacterPortraitUrl, getEraBackdropUrl } from "../data/studioAssets";
import { attachSilentAudioKeepAlive } from "./cinemaSoundEngine";

export const AJIKA_LANGUAGE_OPTIONS: Array<{
  id: AjikaOutputLanguage;
  label: string;
  nativeLabel: string;
  femaleVoice: string;
  maleVoice: string;
}> = [
  {
    id: "km",
    label: "Khmer",
    nativeLabel: "ភាសាខ្មែរ (Khmer)",
    femaleVoice: "km-KH-SreymomNeural",
    maleVoice: "km-KH-PisethNeural"
  },
  {
    id: "en",
    label: "English",
    nativeLabel: "English",
    femaleVoice: "en-US-AriaNeural",
    maleVoice: "en-US-GuyNeural"
  },
  {
    id: "zh",
    label: "Chinese",
    nativeLabel: "中文 (Chinese)",
    femaleVoice: "zh-CN-XiaoxiaoNeural",
    maleVoice: "zh-CN-YunxiNeural"
  },
  {
    id: "th",
    label: "Thai",
    nativeLabel: "ภาษาไทย (Thai)",
    femaleVoice: "th-TH-PremwadeeNeural",
    maleVoice: "th-TH-NiwatNeural"
  },
  {
    id: "vi",
    label: "Vietnamese",
    nativeLabel: "Tiếng Việt",
    femaleVoice: "vi-VN-HoaiMyNeural",
    maleVoice: "vi-VN-NamMinhNeural"
  },
  {
    id: "ja",
    label: "Japanese",
    nativeLabel: "日本語 (Japanese)",
    femaleVoice: "ja-JP-NanamiNeural",
    maleVoice: "ja-JP-KeitaNeural"
  },
  {
    id: "ko",
    label: "Korean",
    nativeLabel: "한국어 (Korean)",
    femaleVoice: "ko-KR-SunHiNeural",
    maleVoice: "ko-KR-InJoonNeural"
  },
  {
    id: "fr",
    label: "French",
    nativeLabel: "Français",
    femaleVoice: "fr-FR-DeniseNeural",
    maleVoice: "fr-FR-HenriNeural"
  }
];

function getVoiceForScene(outputLanguage: AjikaOutputLanguage, characterId: string): string {
  const lang =
    AJIKA_LANGUAGE_OPTIONS.find((l) => l.id === outputLanguage) || AJIKA_LANGUAGE_OPTIONS[0];
  const ch = CHARACTERS.find((c) => c.id === characterId);
  return ch?.gender === "Female" ? lang.femaleVoice : lang.maleVoice;
}

function getTargetDimensions(
  aspectRatio: HybridCinemaAspect,
  qualityMode: AjikaQualityMode
): { width: number; height: number } {
  const isHigh = qualityMode === "high";
  if (aspectRatio === "21:9") {
    return isHigh ? { width: 1512, height: 648 } : { width: 1092, height: 468 };
  }
  if (aspectRatio === "9:16") {
    return isHigh ? { width: 720, height: 1280 } : { width: 540, height: 960 };
  }
  return isHigh ? { width: 1280, height: 720 } : { width: 854, height: 480 };
}

function loadImg(url: string): Promise<HTMLImageElement | null> {
  if (!url) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

// STEP 1: Scene Breakdown API Call
export async function requestAjikaBreakdown(params: {
  storyInput: string;
  artStyle: AjikaArtStyle;
  outputLanguage: AjikaOutputLanguage;
  lightingMode: AjikaLightingMode;
  sceneCount: number;
  qualityMode: AjikaQualityMode;
  selectedModel?: AiEngineId;
}): Promise<AjikaFilmProject> {
  const res = await fetch("/api/ai/ajika-breakdown", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params)
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.message || data?.error || "AJIKA scene breakdown failed");
  }
  return data as AjikaFilmProject;
}

function getLightingTint(lightingMode: AjikaLightingMode, fallbackHex: string): string {
  switch (lightingMode) {
    case "golden_hour":
      return "#F59E0B";
    case "neon_night":
      return "#EC4899";
    case "misty_dawn":
      return "#38BDF8";
    case "dramatic_chiaroscuro":
      return "#F97316";
    case "celestial_glow":
      return "#22D3EE";
    default:
      return fallbackHex || "#22D3EE";
  }
}

// STEP 2: Generate Stylized Keyframe Image per Scene with Character & Set Continuity
export async function generateAjikaSceneKeyframe(params: {
  project: AjikaFilmProject;
  scene: AjikaSceneItem;
  aspectRatio: HybridCinemaAspect;
  qualityMode: AjikaQualityMode;
  lightingMode: AjikaLightingMode;
  customCharacterRefUrl?: string;
}): Promise<string> {
  const { width, height } = getTargetDimensions(params.aspectRatio, params.qualityMode);
  const backdropUrl = getEraBackdropUrl(params.project.eraRealm);
  const charUrl =
    params.customCharacterRefUrl ||
    getCharacterPortraitUrl(params.scene.characterId, params.project.eraRealm);

  const [backdropImg, charImg] = await Promise.all([loadImg(backdropUrl), loadImg(charUrl)]);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;

  const [pHex, sHex] = params.scene.paletteHexes;
  const lightHex = getLightingTint(params.lightingMode, sHex);
  const framingLower = params.scene.compositionFraming.toLowerCase();
  const isClose = /close|ecu|mcu|portrait/i.test(framingLower);
  const isWide = /wide|establish|aerial|long/i.test(framingLower);
  const bgZoom = isClose ? 1.24 : isWide ? 1.02 : 1.12;
  const panShift = ((params.scene.sceneNumber % 3) - 1) * (width * 0.045);

  // Style-specific base filter
  let styleFilter = "contrast(1.1) saturate(1.12)";
  if (params.project.artStyle === "anime") {
    styleFilter = "contrast(1.26) saturate(1.48) brightness(1.04)";
  } else if (params.project.artStyle === "cartoon") {
    styleFilter = "contrast(1.18) saturate(1.4) brightness(1.07)";
  } else if (params.project.artStyle === "cinematic") {
    styleFilter = "contrast(1.22) saturate(1.08) brightness(0.95)";
  }

  // 1. Background Set
  ctx.fillStyle = "#040814";
  ctx.fillRect(0, 0, width, height);
  if (backdropImg) {
    ctx.save();
    ctx.filter = styleFilter;
    const scale = Math.max(width / backdropImg.width, height / backdropImg.height) * bgZoom;
    const dw = backdropImg.width * scale;
    const dh = backdropImg.height * scale;
    ctx.drawImage(backdropImg, (width - dw) / 2 + panShift, (height - dh) / 2, dw, dh);
    ctx.restore();
  }

  // 2. Art Direction Atmospheric Lighting Layer
  ctx.save();
  const atmos = ctx.createLinearGradient(0, 0, width, height);
  atmos.addColorStop(0, `${lightHex}32`);
  atmos.addColorStop(0.55, `${pHex}18`);
  atmos.addColorStop(1, "rgba(2, 6, 18, 0.72)");
  ctx.fillStyle = atmos;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();

  // 3. Grounded Character Layer (soft side feathering anchored flush to bottom; omit on wide narrator establishing shot)
  if (charImg) {
    const isNarrator = params.scene.characterId === "narrator";
    if (!(isWide && isNarrator)) {
      const charScaleFactor = isClose ? 0.9 : isWide ? 0.62 : 0.78;
      const chH = height * charScaleFactor;
      const chW = (charImg.naturalWidth / Math.max(1, charImg.naturalHeight)) * chH;
      const cxOffset = isNarrator ? width * 0.5 : width * (params.scene.sceneNumber % 2 === 1 ? 0.48 : 0.54);
      const cx = cxOffset - chW / 2;
      const cy = height - chH;

      const feath = document.createElement("canvas");
      feath.width = Math.max(1, Math.round(chW));
      feath.height = Math.max(1, Math.round(chH));
      const fctx = feath.getContext("2d");
      if (fctx) {
        fctx.drawImage(charImg, 0, 0, feath.width, feath.height);
        fctx.globalCompositeOperation = "destination-in";
        const horiz = fctx.createLinearGradient(0, 0, feath.width, 0);
        horiz.addColorStop(0, "rgba(0,0,0,0)");
        horiz.addColorStop(0.14, "rgba(0,0,0,1)");
        horiz.addColorStop(0.86, "rgba(0,0,0,1)");
        horiz.addColorStop(1, "rgba(0,0,0,0)");
        fctx.fillStyle = horiz;
        fctx.fillRect(0, 0, feath.width, feath.height);

        const topGrad = fctx.createLinearGradient(0, 0, 0, feath.height * 0.08);
        topGrad.addColorStop(0, "rgba(0,0,0,0)");
        topGrad.addColorStop(1, "rgba(0,0,0,1)");
        fctx.fillStyle = topGrad;
        fctx.fillRect(0, 0, feath.width, feath.height * 0.08);
      }

      ctx.save();
      ctx.globalAlpha = isNarrator ? 0.82 : 0.96;
      ctx.filter = styleFilter;
      ctx.drawImage(feath, cx, cy, chW, chH);
      ctx.restore();
    }
  }

  // 4. Style-specific finishing effects (God rays / Anime sparkles / Cinematic flare)
  ctx.save();
  if (params.project.artStyle === "cinematic" || params.aspectRatio === "21:9") {
    ctx.globalCompositeOperation = "screen";
    const flare = ctx.createLinearGradient(0, height * 0.24, width, height * 0.28);
    flare.addColorStop(0, "rgba(0,0,0,0)");
    flare.addColorStop(0.5, `${lightHex}40`);
    flare.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = flare;
    ctx.fillRect(0, height * 0.23, width, 5);
  }
  if (params.project.artStyle === "anime" || params.project.artStyle === "cartoon") {
    for (let i = 0; i < 14; i++) {
      const px = ((i * 113 + params.scene.sceneNumber * 47) % (width - 60)) + 30;
      const py = ((i * 79 + params.scene.sceneNumber * 29) % (height - 60)) + 30;
      ctx.fillStyle = i % 2 === 0 ? "#FFFFFF" : lightHex;
      ctx.globalAlpha = 0.42;
      ctx.beginPath();
      ctx.arc(px, py, 2.2 + (i % 3), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  // 5. Subtle Cinema Vignette
  ctx.save();
  const vig = ctx.createRadialGradient(
    width / 2,
    height / 2,
    width * 0.25,
    width / 2,
    height / 2,
    width * 0.72
  );
  vig.addColorStop(0, "rgba(0,0,0,0)");
  vig.addColorStop(1, "rgba(2,6,18,0.58)");
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();

  return canvas.toDataURL("image/png");
}

function drawParticlesFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  artStyle: AjikaArtStyle,
  accentHex: string
) {
  ctx.save();
  const count = artStyle === "anime" ? 26 : 18;
  for (let i = 0; i < count; i++) {
    const px = ((i * 97 + t * (artStyle === "anime" ? 38 : 22)) % (w + 40)) - 20;
    const py = ((i * 71 - t * 28) % h + h) % h;
    ctx.fillStyle = i % 2 === 0 ? accentHex : "rgba(255,255,255,0.65)";
    ctx.globalAlpha = 0.25 + 0.25 * Math.sin(t * 2 + i);
    ctx.beginPath();
    ctx.arc(px, py, artStyle === "cartoon" ? 3.2 : 2.1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawCameraMotionFrame(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  w: number,
  h: number,
  progress01: number,
  cam: AjikaSceneItem["cameraMovement"],
  alpha: number = 1
) {
  let zoom = 1.06;
  let dx = 0;
  let dy = 0;
  if (cam === "dolly_in") {
    zoom = 1.03 + progress01 * 0.11;
  } else if (cam === "pan_left") {
    zoom = 1.1;
    dx = (0.5 - progress01) * (w * 0.06);
  } else if (cam === "pan_right") {
    zoom = 1.1;
    dx = (progress01 - 0.5) * (w * 0.06);
  } else if (cam === "crane_up") {
    zoom = 1.12 - progress01 * 0.06;
    dy = (0.5 - progress01) * (h * 0.05);
  } else {
    zoom = 1.04 + progress01 * 0.07;
    dx = (progress01 - 0.5) * (w * 0.035);
    dy = 0;
  }

  ctx.save();
  ctx.globalAlpha = alpha;
  const scale = Math.max(w / img.width, h / img.height) * zoom;
  const dw = img.width * scale;
  const dh = img.height * scale;
  ctx.drawImage(img, (w - dw) / 2 + dx, (h - dh) / 2 + dy, dw, dh);
  ctx.restore();
}

// STEP 3: Render Individual AI Scene Video Clip from Keyframe
export async function renderAjikaSceneClip(params: {
  scene: AjikaSceneItem;
  artStyle: AjikaArtStyle;
  aspectRatio: HybridCinemaAspect;
  qualityMode: AjikaQualityMode;
  brandConfig: BrandConfig;
}): Promise<{ videoUrl: string; videoBlob: Blob }> {
  const { width, height } = getTargetDimensions(params.aspectRatio, params.qualityMode);
  const keyframeImg = await loadImg(params.scene.keyframeUrl || "");
  if (!keyframeImg) {
    throw new Error("Keyframe image missing for scene clip rendering");
  }

  const durationSec = Math.max(3, Math.min(12, params.scene.durationSec || 5));
  const fps = params.qualityMode === "high" ? 30 : 20;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;

  const stream = canvas.captureStream(fps);
  const mimeType = MediaRecorder.isTypeSupported("video/webm;codecs=vp9")
    ? "video/webm;codecs=vp9"
    : "video/webm";
  const recorder = new MediaRecorder(stream, {
    mimeType,
    videoBitsPerSecond: params.qualityMode === "high" ? 4_500_000 : 2_200_000
  });
  const chunks: Blob[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data.size > 0) chunks.push(ev.data);
  };

  const done = new Promise<{ videoUrl: string; videoBlob: Blob }>((resolve) => {
    recorder.onstop = () => {
      const videoBlob = new Blob(chunks, { type: mimeType });
      resolve({ videoUrl: URL.createObjectURL(videoBlob), videoBlob });
    };
  });

  recorder.start(200);
  const startMs = performance.now();
  const totalMs = durationSec * 1000;

  await new Promise<void>((resolveLoop) => {
    const step = () => {
      const elapsed = performance.now() - startMs;
      const p = Math.min(1, elapsed / totalMs);
      ctx.fillStyle = "#030712";
      ctx.fillRect(0, 0, width, height);

      drawCameraMotionFrame(ctx, keyframeImg, width, height, p, params.scene.cameraMovement, 1);
      drawParticlesFrame(
        ctx,
        width,
        height,
        elapsed / 1000,
        params.artStyle,
        params.scene.paletteHexes[1]
      );

      if (params.brandConfig.showWatermark) {
        ctx.save();
        ctx.globalAlpha = 0.72;
        ctx.font = `700 ${Math.round(height * 0.026)}px "Plus Jakarta Sans", sans-serif`;
        ctx.fillStyle = "#F8FAFC";
        ctx.textAlign = "right";
        ctx.fillText(params.brandConfig.brandName || "AJIKA AI – Studio", width - 22, 32);
        ctx.restore();
      }

      if (elapsed >= totalMs) {
        recorder.stop();
        resolveLoop();
        return;
      }
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });

  return done;
}

// STEP 4: Multi-Language Voiceover Synthesis per Scene
export async function synthesizeAjikaSceneVoiceover(params: {
  scene: AjikaSceneItem;
  outputLanguage: AjikaOutputLanguage;
}): Promise<{ audioUrl: string; audioBlob: Blob; durationSec: number }> {
  const voiceShortName = getVoiceForScene(params.outputLanguage, params.scene.characterId);
  const text = params.scene.narrationVoiceoverText.trim() || params.scene.actionDescription;

  const res = await fetch("/api/tts", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      text,
      characterId: params.scene.characterId,
      voiceShortName
    })
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.message || "Voiceover synthesis failed");
  }

  const audioBlob = await res.blob();
  const audioUrl = URL.createObjectURL(audioBlob);

  // Measure real audio duration
  let durationSec = params.scene.durationSec || 5;
  try {
    const arrBuf = await audioBlob.arrayBuffer();
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const tempCtx = new AudioCtx();
    const decoded = await tempCtx.decodeAudioData(arrBuf.slice(0));
    durationSec = Math.max(3.2, decoded.duration + 0.65);
    await tempCtx.close();
  } catch {
    // keep default scene duration if decode unavailable
  }

  return { audioUrl, audioBlob, durationSec };
}

function formatSrtTimestamp(seconds: number): string {
  const safe = Math.max(0, seconds);
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = Math.floor(safe % 60);
  const ms = Math.round((safe - Math.floor(safe)) * 1000);
  return `${String(hrs).padStart(2, "0")}:${String(mins).padStart(2, "0")}:${String(secs).padStart(
    2,
    "0"
  )},${String(Math.min(999, ms)).padStart(3, "0")}`;
}

export function buildAjikaSrtContent(project: AjikaFilmProject): string {
  let offset = 0;
  return project.scenes
    .map((sc, idx) => {
      const dur = Math.max(3.5, sc.durationSec || 5);
      const start = offset;
      const end = offset + dur;
      offset = end;
      const line = (sc.narrationVoiceoverText || sc.actionDescription || "").trim();
      return `${idx + 1}\n${formatSrtTimestamp(start)} --> ${formatSrtTimestamp(end)}\n${line}\n`;
    })
    .join("\n");
}

function wrapCanvasTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 2
): string[] {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return [];
  if (ctx.measureText(clean).width <= maxWidth) return [clean];

  const hasSpaces = /\s/.test(clean) && clean.split(" ").length >= 4;
  const units = hasSpaces ? clean.split(" ") : Array.from(clean);
  const joiner = hasSpaces ? " " : "";
  const lines: string[] = [];
  let current = "";

  for (const unit of units) {
    const candidate = current ? `${current}${joiner}${unit}` : unit;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = unit;
      if (lines.length === maxLines - 1) {
        // Fit remaining on last line with ellipsis if needed
        break;
      }
    }
  }
  if (lines.length < maxLines && current) {
    lines.push(current);
  }
  if (lines.length === maxLines) {
    let last = lines[maxLines - 1];
    while (last.length > 4 && ctx.measureText(`${last}…`).width > maxWidth) {
      last = last.slice(0, -1);
    }
    if (clean.length > lines.join(joiner).length) {
      lines[maxLines - 1] = `${last}…`;
    }
  }
  return lines;
}

// STEP 5: Final Movie Assembly (Consistent Keyframes + Motion + Voiceovers + Ambient Music + Wrapped Subtitles)
export async function assembleAjikaFinalFilm(params: {
  project: AjikaFilmProject;
  aspectRatio: HybridCinemaAspect;
  qualityMode: AjikaQualityMode;
  brandConfig: BrandConfig;
  showSubtitles?: boolean;
  customMusicFile?: File | null;
  onProgress?: (pct: number, msg: string) => void;
}): Promise<{
  videoUrl: string;
  videoBlob: Blob;
  totalDurationSec: number;
  width: number;
  height: number;
}> {
  const { width, height } = getTargetDimensions(params.aspectRatio, params.qualityMode);
  const fps = params.qualityMode === "high" ? 30 : 22;

  params.onProgress?.(8, "កំពុងផ្ទុករូបភាពស្នូល និងសំឡេងរៀបរាប់គ្រប់ឈុត...");

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const audioCtx = new AudioCtx();
  if (audioCtx.state === "suspended") {
    await audioCtx.resume().catch(() => {});
  }
  const dest = audioCtx.createMediaStreamDestination();

  // Optional Real Background Music Track (uploaded by user, auto-ducked around voiceovers)
  const bedGain = audioCtx.createGain();
  bedGain.gain.value = 0.34;
  bedGain.connect(dest);

  let ambientSource: AudioBufferSourceNode | null = null;
  let keepAlive: { stop: () => void } | null = null;

  if (params.customMusicFile) {
    try {
      const ab = await params.customMusicFile.arrayBuffer();
      const ambBuf = await audioCtx.decodeAudioData(ab.slice(0));
      ambientSource = audioCtx.createBufferSource();
      ambientSource.buffer = ambBuf;
      ambientSource.loop = true;
      ambientSource.connect(bedGain);
    } catch {
      ambientSource = null;
    }
  }

  const preparedScenes = await Promise.all(
    params.project.scenes.map(async (scene) => {
      const img = await loadImg(scene.keyframeUrl || "");
      let audioBuffer: AudioBuffer | null = null;
      let dur = Math.max(4, scene.durationSec || 5);
      if (scene.voiceoverAudioBlob) {
        try {
          const ab = await scene.voiceoverAudioBlob.arrayBuffer();
          audioBuffer = await audioCtx.decodeAudioData(ab.slice(0));
          dur = Math.max(4, audioBuffer.duration + 0.7);
        } catch {
          // ignore audio decode error
        }
      }
      return { scene, img, audioBuffer, durationSec: dur };
    })
  );

  // Schedule each scene's real voiceover cleanly on the master audio timeline
  let timelineOffsetSec = 0;
  const segments = preparedScenes.map((item) => {
    const startSec = timelineOffsetSec;
    const endSec = startSec + item.durationSec;
    timelineOffsetSec = endSec;
    return { ...item, startSec, endSec };
  });
  const totalDurationSec = timelineOffsetSec || 10;

  const voiceGain = audioCtx.createGain();
  voiceGain.gain.value = 1.0;
  voiceGain.connect(dest);

  const audioBaseTime = audioCtx.currentTime + 0.12;
  if (ambientSource) {
    bedGain.gain.setValueAtTime(0.34, audioBaseTime);
  } else {
    bedGain.gain.setValueAtTime(0, audioBaseTime);
  }

  let hasAnyVoice = false;
  for (const seg of segments) {
    if (seg.audioBuffer) {
      hasAnyVoice = true;
      const src = audioCtx.createBufferSource();
      src.buffer = seg.audioBuffer;
      src.connect(voiceGain);
      const vStart = audioBaseTime + seg.startSec + 0.2;
      const vEnd = vStart + seg.audioBuffer.duration;
      src.start(vStart);

      // Smooth auto-ducking of uploaded music during voiceover
      if (ambientSource) {
        bedGain.gain.setTargetAtTime(0.14, Math.max(audioBaseTime, vStart - 0.12), 0.15);
        bedGain.gain.setTargetAtTime(0.34, vEnd + 0.08, 0.25);
      }
    }
  }

  if (!ambientSource && !hasAnyVoice) {
    keepAlive = attachSilentAudioKeepAlive(audioCtx, dest, audioBaseTime);
  }

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;

  const combinedStream = new MediaStream([
    ...canvas.captureStream(fps).getVideoTracks(),
    ...dest.stream.getAudioTracks()
  ]);

  const mimeType = MediaRecorder.isTypeSupported("video/webm;codecs=vp9,opus")
    ? "video/webm;codecs=vp9,opus"
    : "video/webm";
  const recorder = new MediaRecorder(combinedStream, {
    mimeType,
    videoBitsPerSecond: params.qualityMode === "high" ? 5_200_000 : 2_600_000
  });
  const chunks: Blob[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data.size > 0) chunks.push(ev.data);
  };

  const donePromise = new Promise<{
    videoUrl: string;
    videoBlob: Blob;
    totalDurationSec: number;
    width: number;
    height: number;
  }>((resolve) => {
    recorder.onstop = () => {
      try {
        ambientSource?.stop();
        keepAlive?.stop();
        void audioCtx.close();
      } catch {
        // ignore close errors
      }
      const videoBlob = new Blob(chunks, { type: mimeType });
      resolve({
        videoUrl: URL.createObjectURL(videoBlob),
        videoBlob,
        totalDurationSec,
        width,
        height
      });
    };
  });

  ambientSource?.start(audioBaseTime);
  recorder.start(250);

  const startMs = performance.now();
  const totalMs = totalDurationSec * 1000;

  await new Promise<void>((resolveLoop) => {
    const drawTick = () => {
      const elapsedMs = performance.now() - startMs;
      const tSec = elapsedMs / 1000;
      const pct = Math.min(98, Math.round(12 + (elapsedMs / totalMs) * 86));

      const segIdx = Math.max(
        0,
        segments.findIndex((s) => tSec >= s.startSec && tSec <= s.endSec)
      );
      const active = segments[segIdx] || segments[segments.length - 1];
      const nextSeg = segments[segIdx + 1];
      const localSec = Math.max(0, tSec - active.startSec);
      const localProgress = Math.min(1, localSec / Math.max(0.1, active.durationSec));

      params.onProgress?.(
        pct,
        `កំពុងផ្គុំភាពយន្តបញ្ចប់ ឈុតទី ${active.scene.sceneNumber}/${segments.length}`
      );

      ctx.fillStyle = "#030712";
      ctx.fillRect(0, 0, width, height);

      if (active.img) {
        drawCameraMotionFrame(
          ctx,
          active.img,
          width,
          height,
          localProgress,
          active.scene.cameraMovement,
          1
        );
      }

      // Smooth 0.45s crossfade transition into next scene
      const timeRemainingInSeg = active.endSec - tSec;
      if (nextSeg?.img && timeRemainingInSeg < 0.45 && timeRemainingInSeg >= 0) {
        const blendAlpha = 1 - timeRemainingInSeg / 0.45;
        drawCameraMotionFrame(
          ctx,
          nextSeg.img,
          width,
          height,
          0,
          nextSeg.scene.cameraMovement,
          blendAlpha
        );
      }

      drawParticlesFrame(
        ctx,
        width,
        height,
        tSec,
        params.project.artStyle,
        active.scene.paletteHexes[1]
      );

      // Localized Wrapped Cinema Subtitles
      if (params.showSubtitles !== false) {
        ctx.save();
        const barGrad = ctx.createLinearGradient(0, height * 0.68, 0, height);
        barGrad.addColorStop(0, "rgba(2, 6, 18, 0)");
        barGrad.addColorStop(1, "rgba(2, 6, 18, 0.90)");
        ctx.fillStyle = barGrad;
        ctx.fillRect(0, height * 0.68, width, height * 0.32);

        const fontSize = Math.max(15, Math.round(height * 0.034));
        ctx.font = `600 ${fontSize}px "Cormorant Garamond", "Moulpali", serif`;
        ctx.fillStyle = "#FFFFFF";
        ctx.textAlign = "center";
        ctx.shadowColor = "rgba(0,0,0,0.9)";
        ctx.shadowBlur = 8;

        const maxSubWidth = width * 0.84;
        const lines = wrapCanvasTextLines(
          ctx,
          active.scene.narrationVoiceoverText || active.scene.actionDescription,
          maxSubWidth,
          2
        );
        const lineHeight = Math.round(fontSize * 1.38);
        const bottomBase = height - Math.round(height * 0.048);
        lines.forEach((ln, idx) => {
          const y = bottomBase - (lines.length - 1 - idx) * lineHeight;
          ctx.fillText(ln, width / 2, y);
        });
        ctx.restore();
      }

      if (params.brandConfig.showWatermark) {
        ctx.save();
        ctx.globalAlpha = 0.76;
        ctx.font = `700 ${Math.round(height * 0.026)}px "Plus Jakarta Sans", sans-serif`;
        ctx.fillStyle = "#F8FAFC";
        ctx.textAlign = "right";
        ctx.fillText(params.brandConfig.brandName || "AJIKA AI – Studio", width - 24, 34);
        ctx.restore();
      }

      if (elapsedMs >= totalMs) {
        recorder.stop();
        resolveLoop();
        return;
      }
      requestAnimationFrame(drawTick);
    };
    requestAnimationFrame(drawTick);
  });

  return donePromise;
}
