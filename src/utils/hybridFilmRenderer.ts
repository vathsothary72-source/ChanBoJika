import {
  AiEngineId,
  BrandConfig,
  CinemaResolutionTarget,
  DirectorShotCard,
  DirectorStoryboardPlan,
  EraRealmId,
  HybridCinemaAspect,
  HybridFilmDirectionPlan,
  HybridLightingPreset
} from "../types";
import { getCharacterPortraitUrl, getEraBackdropUrl } from "../data/studioAssets";
import { CHARACTERS } from "../data/characters";
import { attachSilentAudioKeepAlive } from "./cinemaSoundEngine";

export type ActorIsolationMode = "soft_feather" | "chroma_green" | "luma_studio" | "full_blend";

export interface HybridRenderResult {
  videoUrl: string;
  videoBlob: Blob;
  durationSec: number;
  width: number;
  height: number;
  title: string;
}

export async function directHybridFilmWithAI(params: {
  prompt: string;
  targetScenePreset: Exclude<EraRealmId, "auto">;
  lightingPreset: HybridLightingPreset;
  costumeStyle: string;
  aspectRatio: HybridCinemaAspect;
  resolution: CinemaResolutionTarget;
  targetDurationSec: number;
  actorMediaKind: "video" | "image";
  selectedModel?: AiEngineId;
}): Promise<HybridFilmDirectionPlan> {
  const res = await fetch("/api/ai/hybrid-film-direct", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params)
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.message || data?.error || "Hybrid film direction failed");
  }
  return data as HybridFilmDirectionPlan;
}

export async function generateDirectorStoryboardWithAI(params: {
  concept: string;
  characterBibleSummary?: string;
  targetDurationSec: number;
  aspectRatio: HybridCinemaAspect;
  resolution: CinemaResolutionTarget;
  shotCount: number;
  eraRealmHint: EraRealmId;
  referenceImageBase64?: string;
  referenceMimeType?: string;
  selectedModel?: AiEngineId;
}): Promise<DirectorStoryboardPlan> {
  const res = await fetch("/api/ai/director-storyboard", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params)
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.message || data?.error || "Director storyboard generation failed");
  }
  return data as DirectorStoryboardPlan;
}

function resolveCanvasDims(
  aspectRatio: HybridCinemaAspect,
  resolution: CinemaResolutionTarget
): { width: number; height: number } {
  if (aspectRatio === "21:9") {
    return resolution === "4K"
      ? { width: 1920, height: 822 }
      : { width: 1512, height: 648 };
  }
  if (aspectRatio === "9:16") {
    return resolution === "4K"
      ? { width: 900, height: 1600 }
      : { width: 720, height: 1280 };
  }
  return resolution === "4K"
    ? { width: 1920, height: 1080 }
    : { width: 1280, height: 720 };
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

function loadVideo(url: string): Promise<HTMLVideoElement | null> {
  if (!url) return Promise.resolve(null);
  return new Promise((resolve) => {
    const vid = document.createElement("video");
    vid.crossOrigin = "anonymous";
    vid.muted = true;
    vid.loop = true;
    vid.playsInline = true;
    const done = (ok: boolean) => resolve(ok ? vid : null);
    vid.onloadeddata = () => done(true);
    vid.onerror = () => done(false);
    vid.src = url;
    vid.load();
  });
}

function drawParticles(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  mode: HybridFilmDirectionPlan["lightingGrade"]["particleMode"],
  rimHex: string
) {
  ctx.save();
  if (mode === "rain") {
    ctx.strokeStyle = "rgba(186, 230, 253, 0.35)";
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 65; i++) {
      const x = ((i * 97 + t * 240) % (w + 120)) - 60;
      const y = ((i * 61 + t * 860) % (h + 120)) - 60;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - 14, y + 38);
      ctx.stroke();
    }
  } else if (mode === "lasers") {
    ctx.globalCompositeOperation = "screen";
    for (let i = 0; i < 6; i++) {
      const angle = Math.sin(t * 1.4 + i) * 0.45;
      const sx = (w / 6) * (i + 0.5);
      ctx.strokeStyle = i % 2 === 0 ? `${rimHex}55` : "rgba(34,211,238,0.32)";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx + Math.sin(angle) * h, h);
      ctx.stroke();
    }
  } else {
    const count = mode === "embers" ? 36 : 28;
    for (let i = 0; i < count; i++) {
      const seed = i * 37.7;
      const px = ((Math.sin(seed + t * 0.5) * 0.5 + 0.5) * w);
      const speed = mode === "embers" ? -55 : 22;
      const py = (((i * 53 + t * speed) % h) + h) % h;
      const radius = mode === "petals" ? 4.5 : 2.5 + (i % 3);
      ctx.fillStyle = mode === "embers" ? rimHex : "rgba(255, 240, 200, 0.48)";
      ctx.globalAlpha = 0.28 + 0.35 * Math.sin(t * 2 + i);
      ctx.beginPath();
      ctx.ellipse(px, py, radius, radius * (mode === "petals" ? 0.55 : 1), t + i, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function processActorFrameWithIsolation(
  actorCanvas: HTMLCanvasElement,
  actorCtx: CanvasRenderingContext2D,
  source: HTMLVideoElement | HTMLImageElement,
  srcW: number,
  srcH: number,
  isolationMode: ActorIsolationMode,
  chromaStrength: number,
  filterCss: string
) {
  if (actorCanvas.width !== srcW || actorCanvas.height !== srcH) {
    actorCanvas.width = srcW;
    actorCanvas.height = srcH;
  }
  actorCtx.clearRect(0, 0, srcW, srcH);
  actorCtx.save();
  actorCtx.filter = filterCss || "none";
  actorCtx.drawImage(source, 0, 0, srcW, srcH);
  actorCtx.restore();

  if (isolationMode === "chroma_green" || isolationMode === "luma_studio") {
    const imgData = actorCtx.getImageData(0, 0, srcW, srcH);
    const data = imgData.data;
    const threshold = 24 + chromaStrength * 65;

    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      if (isolationMode === "chroma_green") {
        const greenDominance = g - Math.max(r, b);
        if (greenDominance > threshold * 0.45 && g > 70) {
          const fade = Math.max(0, 1 - (greenDominance - threshold * 0.25) / 38);
          data[i + 3] = Math.round(data[i + 3] * fade);
          if (fade > 0) data[i + 1] = Math.min(g, Math.max(r, b) + 6);
        }
      } else {
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        if (lum < threshold * 0.72) {
          const fade = Math.max(0, lum / (threshold * 0.72));
          data[i + 3] = Math.round(data[i + 3] * fade * fade);
        }
      }
    }
    actorCtx.putImageData(imgData, 0, 0);
  }
}

function drawWatermarkedBrand(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  brandConfig: BrandConfig
) {
  if (!brandConfig.showWatermark) return;
  ctx.save();
  ctx.globalAlpha = Math.max(0.2, Math.min(0.95, brandConfig.logoOpacity || 0.78));
  ctx.font = `700 ${Math.round(Math.max(14, w * 0.014))}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillStyle =
    brandConfig.badgeStyle === "gold" ? "rgba(253, 224, 71, 0.92)" : "rgba(248, 250, 252, 0.88)";
  ctx.shadowColor = "rgba(0,0,0,0.65)";
  ctx.shadowBlur = 8;

  const pos = brandConfig.logoPosition || "top-right";
  const isLeft = pos.includes("left");
  const isBottom = pos.includes("bottom");
  const isCenter = pos === "center";

  ctx.textAlign = isCenter ? "center" : isLeft ? "left" : "right";
  const x = isCenter ? w / 2 : isLeft ? 28 : w - 28;
  const y = isCenter ? Math.round(h * 0.5) : isBottom ? h - 26 : 38;
  ctx.fillText(brandConfig.brandName || "J.K StudioAi", x, y);
  ctx.restore();
}

export async function renderHybridLiveActionVideo(params: {
  plan: HybridFilmDirectionPlan;
  actorVideoUrl?: string;
  actorImageUrl?: string;
  customBackdropUrl?: string;
  isolationMode: ActorIsolationMode;
  chromaStrength: number; // 0..1
  actorScale: number; // 0.5..1.3
  aspectRatio: HybridCinemaAspect;
  resolution: CinemaResolutionTarget;
  durationSec: number;
  brandConfig: BrandConfig;
  customMusicFile?: File | null;
  onProgress?: (pct: number, msg: string) => void;
}): Promise<HybridRenderResult> {
  const { width, height } = resolveCanvasDims(params.aspectRatio, params.resolution);
  const safeDuration = Math.max(5, Math.min(35, params.durationSec || 10));

  params.onProgress?.(10, "កំពុងរៀបចំផ្ទៃ AI Backdrop និងសកម្មភាពតួអង្គពិត...");
  const backdropUrl = params.customBackdropUrl || getEraBackdropUrl(params.plan.eraRealm);
  const [backdropImg, actorVid, actorImg] = await Promise.all([
    loadImg(backdropUrl),
    params.actorVideoUrl ? loadVideo(params.actorVideoUrl) : Promise.resolve(null),
    !params.actorVideoUrl && params.actorImageUrl ? loadImg(params.actorImageUrl) : Promise.resolve(null)
  ]);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;

  const actorCanvas = document.createElement("canvas");
  const actorCtx = actorCanvas.getContext("2d", { willReadFrequently: true })!;

  // Real uploaded audio track (or silent keepalive if none)
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const audioCtx = new AudioCtx();
  if (audioCtx.state === "suspended") {
    await audioCtx.resume().catch(() => {});
  }
  const dest = audioCtx.createMediaStreamDestination();
  const masterGain = audioCtx.createGain();
  masterGain.gain.value = 0.65;
  masterGain.connect(dest);

  let musicSrc: AudioBufferSourceNode | null = null;
  let keepAlive: { stop: () => void } | null = null;
  if (params.customMusicFile) {
    try {
      const ab = await params.customMusicFile.arrayBuffer();
      const decoded = await audioCtx.decodeAudioData(ab.slice(0));
      musicSrc = audioCtx.createBufferSource();
      musicSrc.buffer = decoded;
      musicSrc.loop = true;
      musicSrc.connect(masterGain);
    } catch {
      musicSrc = null;
    }
  }
  if (!musicSrc) {
    keepAlive = attachSilentAudioKeepAlive(audioCtx, dest);
  }

  const canvasStream = canvas.captureStream(30);
  const combinedStream = new MediaStream([
    ...canvasStream.getVideoTracks(),
    ...dest.stream.getAudioTracks()
  ]);

  const mimeType = MediaRecorder.isTypeSupported("video/webm;codecs=vp9,opus")
    ? "video/webm;codecs=vp9,opus"
    : "video/webm";
  const recorder = new MediaRecorder(combinedStream, {
    mimeType,
    videoBitsPerSecond: params.resolution === "4K" ? 8_000_000 : 4_800_000
  });
  const chunks: Blob[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data.size > 0) chunks.push(ev.data);
  };

  const startedPromise = new Promise<HybridRenderResult>((resolve) => {
    recorder.onstop = () => {
      try {
        musicSrc?.stop();
        keepAlive?.stop();
        void audioCtx.close();
      } catch {
        // ignore close errors
      }
      actorVid?.pause();
      const videoBlob = new Blob(chunks, { type: mimeType });
      const videoUrl = URL.createObjectURL(videoBlob);
      resolve({
        videoUrl,
        videoBlob,
        durationSec: safeDuration,
        width,
        height,
        title: params.plan.titleKhmer || "Hybrid_AI_Film_21x9"
      });
    };
  });

  if (actorVid) {
    actorVid.currentTime = 0;
    await actorVid.play().catch(() => {});
  }
  musicSrc?.start();
  recorder.start(250);

  const startMs = performance.now();
  const totalMs = safeDuration * 1000;

  await new Promise<void>((resolveLoop) => {
    const tick = () => {
      const elapsedMs = performance.now() - startMs;
      const t = elapsedMs / 1000;
      const pct = Math.min(98, Math.round(15 + (elapsedMs / totalMs) * 82));
      params.onProgress?.(pct, `កំពុងផ្សំ Hybrid Live-Action + AI (${t.toFixed(1)}s / ${safeDuration}s)`);

      // 1. Camera tracking transform for AI Backdrop
      ctx.fillStyle = "#040814";
      ctx.fillRect(0, 0, width, height);

      const cam = params.plan.cameraTrackingStyle;
      const p = Math.min(1, t / Math.max(0.1, safeDuration));
      const zoom =
        cam === "dolly_push"
          ? 1.04 + p * 0.08
          : cam === "crane_reveal"
            ? 1.12 - p * 0.06
            : 1.06;
      const panX = cam === "anamorphic_pan" ? (p - 0.5) * 28 : (p - 0.5) * 12;
      const panY = cam === "steadicam_orbit" ? (0.5 - p) * 10 : 0;

      if (backdropImg) {
        ctx.save();
        ctx.filter = params.plan.lightingGrade.filterCss || "contrast(1.1)";
        const scale = Math.max(width / backdropImg.width, height / backdropImg.height) * zoom;
        const dw = backdropImg.width * scale;
        const dh = backdropImg.height * scale;
        ctx.drawImage(backdropImg, (width - dw) / 2 + panX, (height - dh) / 2 + panY, dw, dh);
        ctx.restore();
      }

      // 2. Atmospheric lighting wash
      ctx.save();
      const grad = ctx.createRadialGradient(
        width * 0.5,
        height * 0.35,
        width * 0.08,
        width * 0.5,
        height * 0.5,
        width * 0.72
      );
      grad.addColorStop(0, `${params.plan.lightingGrade.tintHex}18`);
      grad.addColorStop(1, "rgba(2, 6, 18, 0.62)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();

      // 3. Composite Live-Action Actor (Video or Image) with Rim Light & Isolation
      const actorSource = actorVid || actorImg;
      if (actorSource) {
        const rawW = actorVid ? actorVid.videoWidth || 640 : (actorImg?.naturalWidth || 640);
        const rawH = actorVid ? actorVid.videoHeight || 640 : (actorImg?.naturalHeight || 640);
        const procW = Math.min(540, rawW);
        const procH = Math.round((rawH / Math.max(1, rawW)) * procW);

        processActorFrameWithIsolation(
          actorCanvas,
          actorCtx,
          actorSource,
          procW,
          procH,
          params.isolationMode,
          params.chromaStrength,
          params.plan.lightingGrade.filterCss
        );

        const targetH = height * 0.9 * Math.max(0.55, Math.min(1.25, params.actorScale));
        const targetW = (procW / Math.max(1, procH)) * targetH;
        const ax = (width - targetW) / 2 + panX * 0.25;
        const ay = height - targetH;

        ctx.save();
        ctx.shadowColor = params.plan.lightingGrade.rimLightHex;
        ctx.shadowBlur = 18;
        ctx.drawImage(actorCanvas, ax, ay, targetW, targetH);
        ctx.restore();
      }

      // 4. Procedural VFX & Anamorphic Cinema Streaks
      drawParticles(
        ctx,
        width,
        height,
        t,
        params.plan.lightingGrade.particleMode,
        params.plan.lightingGrade.rimLightHex
      );

      if (params.aspectRatio === "21:9") {
        ctx.save();
        ctx.globalCompositeOperation = "screen";
        const flare = ctx.createLinearGradient(0, height * 0.25, width, height * 0.27);
        flare.addColorStop(0, "rgba(0,0,0,0)");
        flare.addColorStop(0.5, `${params.plan.lightingGrade.rimLightHex}26`);
        flare.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = flare;
        ctx.fillRect(0, height * 0.22, width, 4);
        ctx.restore();
      }

      drawWatermarkedBrand(ctx, width, height, params.brandConfig);

      if (elapsedMs >= totalMs) {
        recorder.stop();
        resolveLoop();
        return;
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });

  return startedPromise;
}

export async function renderDirectorStoryboardFilm(params: {
  plan: DirectorStoryboardPlan;
  brandConfig: BrandConfig;
  customMusicFile?: File | null;
  onProgress?: (pct: number, msg: string) => void;
}): Promise<HybridRenderResult> {
  const approvedShots: DirectorShotCard[] = params.plan.shots.filter((s) => s.approved);
  const shotsToRender = approvedShots.length > 0 ? approvedShots : params.plan.shots;
  const { width, height } = resolveCanvasDims(params.plan.aspectRatio, params.plan.resolution);

  // Compress long 180s storyboards into crisp ~24-40s preview encode while showing accurate shot pacing
  const rawTotal = shotsToRender.reduce((sum, s) => sum + s.durationSec, 0) || 30;
  const renderCapSec = Math.min(36, Math.max(12, rawTotal));
  const timeScale = renderCapSec / rawTotal;

  params.onProgress?.(10, "កំពុងផ្ទុករូបភាពតួអង្គ និងប្លង់ Director Storyboard...");
  const backdropImg = await loadImg(getEraBackdropUrl(params.plan.eraRealm));
  const uniqueChars = Array.from(new Set(shotsToRender.map((s) => s.characterId)));
  const portraitMap = new Map<string, HTMLImageElement | null>();
  await Promise.all(
    uniqueChars.map(async (cid) => {
      const img = await loadImg(getCharacterPortraitUrl(cid, params.plan.eraRealm));
      portraitMap.set(cid, img);
    })
  );

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;

  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const audioCtx = new AudioCtx();
  if (audioCtx.state === "suspended") {
    await audioCtx.resume().catch(() => {});
  }
  const dest = audioCtx.createMediaStreamDestination();
  const gain = audioCtx.createGain();
  gain.gain.value = 0.65;
  gain.connect(dest);

  let sbMusicSrc: AudioBufferSourceNode | null = null;
  let sbKeepAlive: { stop: () => void } | null = null;
  if (params.customMusicFile) {
    try {
      const ab = await params.customMusicFile.arrayBuffer();
      const decoded = await audioCtx.decodeAudioData(ab.slice(0));
      sbMusicSrc = audioCtx.createBufferSource();
      sbMusicSrc.buffer = decoded;
      sbMusicSrc.loop = true;
      sbMusicSrc.connect(gain);
    } catch {
      sbMusicSrc = null;
    }
  }
  if (!sbMusicSrc) {
    sbKeepAlive = attachSilentAudioKeepAlive(audioCtx, dest);
  }

  const stream = new MediaStream([
    ...canvas.captureStream(30).getVideoTracks(),
    ...dest.stream.getAudioTracks()
  ]);
  const mimeType = MediaRecorder.isTypeSupported("video/webm;codecs=vp9,opus")
    ? "video/webm;codecs=vp9,opus"
    : "video/webm";
  const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 4_500_000 });
  const chunks: Blob[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };

  const donePromise = new Promise<HybridRenderResult>((resolve) => {
    recorder.onstop = () => {
      try {
        sbMusicSrc?.stop();
        sbKeepAlive?.stop();
        void audioCtx.close();
      } catch {
        // ignore
      }
      const videoBlob = new Blob(chunks, { type: mimeType });
      resolve({
        videoUrl: URL.createObjectURL(videoBlob),
        videoBlob,
        durationSec: renderCapSec,
        width,
        height,
        title: params.plan.titleKhmer || "Director_Storyboard_Film"
      });
    };
  });

  sbMusicSrc?.start();
  recorder.start(250);

  const shotTimeline = shotsToRender.map((shot) => ({
    shot,
    renderDurationMs: Math.max(1800, shot.durationSec * timeScale * 1000)
  }));
  const totalMs = shotTimeline.reduce((s, item) => s + item.renderDurationMs, 0);
  const startMs = performance.now();

  await new Promise<void>((resolveLoop) => {
    const drawFrame = () => {
      const elapsed = performance.now() - startMs;
      const pct = Math.min(98, Math.round(15 + (elapsed / totalMs) * 82));

      let acc = 0;
      let activeItem = shotTimeline[shotTimeline.length - 1];
      let localProgress = 0;
      for (const item of shotTimeline) {
        if (elapsed <= acc + item.renderDurationMs) {
          activeItem = item;
          localProgress = Math.max(0, Math.min(1, (elapsed - acc) / item.renderDurationMs));
          break;
        }
        acc += item.renderDurationMs;
      }

      const shot = activeItem.shot;
      params.onProgress?.(pct, `កំពុងថតឈុតទី ${shot.shotNumber}/${shotsToRender.length} (${shot.shotSize})`);

      ctx.fillStyle = "#030712";
      ctx.fillRect(0, 0, width, height);

      if (backdropImg) {
        const zoom = shot.shotSize === "ECU" || shot.shotSize === "CU" ? 1.24 : 1.05 + localProgress * 0.08;
        const panX = (localProgress - 0.5) * (shot.shotSize === "TRACK" ? 50 : 20);
        const scale = Math.max(width / backdropImg.width, height / backdropImg.height) * zoom;
        const dw = backdropImg.width * scale;
        const dh = backdropImg.height * scale;
        ctx.save();
        ctx.filter = "contrast(1.1) brightness(0.76)";
        ctx.drawImage(backdropImg, (width - dw) / 2 + panX, (height - dh) / 2, dw, dh);
        ctx.restore();
      }

      const portrait = portraitMap.get(shot.characterId);
      if (portrait) {
        const ph = height * (shot.shotSize === "ECU" ? 0.94 : shot.shotSize === "WS" ? 0.68 : 0.84);
        const pw = (portrait.naturalWidth / Math.max(1, portrait.naturalHeight)) * ph;
        const px = (width - pw) / 2 + (localProgress - 0.5) * 14;
        const py = height - ph;

        const feath = document.createElement("canvas");
        feath.width = Math.max(1, Math.round(pw));
        feath.height = Math.max(1, Math.round(ph));
        const fctx = feath.getContext("2d");
        if (fctx) {
          fctx.drawImage(portrait, 0, 0, feath.width, feath.height);
          fctx.globalCompositeOperation = "destination-in";
          const horiz = fctx.createLinearGradient(0, 0, feath.width, 0);
          horiz.addColorStop(0, "rgba(0,0,0,0)");
          horiz.addColorStop(0.14, "rgba(0,0,0,1)");
          horiz.addColorStop(0.86, "rgba(0,0,0,1)");
          horiz.addColorStop(1, "rgba(0,0,0,0)");
          fctx.fillStyle = horiz;
          fctx.fillRect(0, 0, feath.width, feath.height);
        }

        ctx.save();
        ctx.drawImage(feath, px, py, pw, ph);
        ctx.restore();
      }

      // Cinema Slate & Khmer Dialogue Subtitle Bar
      ctx.save();
      const grad = ctx.createLinearGradient(0, height * 0.68, 0, height);
      grad.addColorStop(0, "rgba(2, 6, 18, 0)");
      grad.addColorStop(1, "rgba(2, 6, 18, 0.88)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, height * 0.68, width, height * 0.32);

      const charInfo = CHARACTERS.find((c) => c.id === shot.characterId);
      ctx.font = `700 ${Math.round(height * 0.024)}px "JetBrains Mono", monospace`;
      ctx.fillStyle = "#FBBF24";
      ctx.textAlign = "left";
      ctx.fillText(
        `SHOT ${String(shot.shotNumber).padStart(2, "0")} · ${shot.shotSize} · ${shot.cameraLanguage}`,
        28,
        38
      );

      ctx.font = `700 ${Math.round(height * 0.036)}px "Cormorant Garamond", "Moulpali", serif`;
      ctx.fillStyle = "#FFFFFF";
      ctx.textAlign = "center";
      const line = `${charInfo ? `${charInfo.khmerName}: ` : ""}${shot.dialogueOrActionKhmer}`;
      ctx.fillText(line.slice(0, 74), width / 2, height - 42);
      ctx.restore();

      drawWatermarkedBrand(ctx, width, height, params.brandConfig);

      if (elapsed >= totalMs) {
        recorder.stop();
        resolveLoop();
        return;
      }
      requestAnimationFrame(drawFrame);
    };
    requestAnimationFrame(drawFrame);
  });

  return donePromise;
}
