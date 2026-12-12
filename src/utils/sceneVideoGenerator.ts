import {
  ActingGesture,
  BrandConfig,
  CharacterIdentityProfile,
  CinemaFormat,
  EraRealmId,
  FluxVideoStyle,
  Scene,
  SceneVideoChoreography,
  StoryProject,
  StudioMasterPreset
} from "../types";
import { getCharacter } from "../data/characters";
import {
  createDefaultCharacterBible,
  ERA_REALM_PRESETS,
  getCharacterPortraitUrl,
  getEraBackdropUrl
} from "../data/studioAssets";
import { STUDIO_PRESETS, synthesizeSceneAudio } from "./audio";
import { getStoredAiEngine } from "./aiRegistry";
import {
  attachSilentAudioKeepAlive,
  attachUploadedAudioBed
} from "./cinemaSoundEngine";

export interface GeneratedSceneVideoResult {
  videoUrl: string;
  videoBlob: Blob;
  audioUrl: string;
  audioBlob: Blob;
  duration: number;
  choreography: SceneVideoChoreography;
}

export interface MovieChapterMarker {
  sceneId: string;
  index: number;
  characterName: string;
  startSec: number;
  duration: number;
}

export interface GeneratedFullMovieResult {
  videoUrl: string;
  videoBlob: Blob;
  totalDuration: number;
  updatedScenes: Scene[];
  chapters: MovieChapterMarker[];
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = (e) => reject(e);
    img.src = src;
  });
}

function wrapKhmerLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const tokens = text.split(/(\s+|[។!?])/);
  const lines: string[] = [];
  let line = "";
  for (const tok of tokens) {
    const candidate = line + tok;
    if (ctx.measureText(candidate).width > maxWidth && line.trim()) {
      lines.push(line.trim());
      line = tok;
    } else {
      line = candidate;
    }
  }
  if (line.trim()) lines.push(line.trim());
  return lines;
}

function createFeatheredActorCanvas(img: HTMLImageElement, isShadowSilhouette = false): HTMLCanvasElement {
  const w = img.naturalWidth || 768;
  const h = img.naturalHeight || 1024;
  const off = document.createElement("canvas");
  off.width = w;
  off.height = h;
  const octx = off.getContext("2d");
  if (!octx) return off;

  if (isShadowSilhouette) {
    octx.filter = "blur(5px) brightness(0.32) contrast(1.25)";
  }
  octx.drawImage(img, 0, 0, w, h);
  octx.filter = "none";

  octx.globalCompositeOperation = "destination-in";

  // Softly blend left, right, and top borders while keeping the bottom grounded solid
  const horizGrad = octx.createLinearGradient(0, 0, w, 0);
  horizGrad.addColorStop(0, "rgba(0,0,0,0)");
  horizGrad.addColorStop(0.14, "rgba(0,0,0,1)");
  horizGrad.addColorStop(0.86, "rgba(0,0,0,1)");
  horizGrad.addColorStop(1, "rgba(0,0,0,0)");
  octx.fillStyle = horizGrad;
  octx.fillRect(0, 0, w, h);

  const topGrad = octx.createLinearGradient(0, 0, 0, h * 0.08);
  topGrad.addColorStop(0, "rgba(0,0,0,0)");
  topGrad.addColorStop(1, "rgba(0,0,0,1)");
  octx.fillStyle = topGrad;
  octx.fillRect(0, 0, w, h * 0.08);

  return off;
}

function createBlurredBackdropCanvas(img: HTMLImageElement): HTMLCanvasElement {
  const w = Math.min(1280, img.naturalWidth || 1280);
  const h = Math.round((w / Math.max(1, img.naturalWidth)) * (img.naturalHeight || 720));
  const off = document.createElement("canvas");
  off.width = w;
  off.height = h;
  const octx = off.getContext("2d");
  if (!octx) return off;

  octx.filter = "blur(6px) brightness(0.88)";
  octx.drawImage(img, 0, 0, w, h);
  octx.filter = "none";
  return off;
}

function drawDustDissolveWipe(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  wipeProgress: number,
  auraHex: string
) {
  if (wipeProgress <= 0 || wipeProgress >= 1) return;
  ctx.save();
  const sweepX = (wipeProgress * 1.4 - 0.2) * width;
  const bandW = width * 0.26;

  const grad = ctx.createLinearGradient(sweepX - bandW, 0, sweepX + bandW, height * 0.35);
  grad.addColorStop(0, "rgba(255,255,255,0)");
  grad.addColorStop(0.5, "rgba(255,255,255,0.42)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  for (let i = 0; i < 68; i++) {
    const seed = (i * 97.31) % 1;
    const py = ((i * 53.17) % 1) * height;
    const px = sweepX + (seed - 0.5) * bandW * 1.65 + Math.sin(py * 0.02 + wipeProgress * 8) * 18;
    const r = 1.4 + (i % 4) * 1.1;
    ctx.fillStyle = i % 3 === 0 ? auraHex : "rgba(255,255,255,0.88)";
    ctx.globalAlpha = Math.sin(wipeProgress * Math.PI) * (0.45 + seed * 0.55);
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawAnamorphicFlare(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  t: number,
  auraHex: string,
  intensity: number
) {
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  const flareY = height * 0.26 + Math.sin(t * 0.7) * 12;
  const streakGrad = ctx.createLinearGradient(0, flareY, width, flareY);
  streakGrad.addColorStop(0, "rgba(0,0,0,0)");
  streakGrad.addColorStop(0.32, `${auraHex}18`);
  streakGrad.addColorStop(0.5, `rgba(255, 250, 235, ${0.14 + intensity * 0.14})`);
  streakGrad.addColorStop(0.68, `${auraHex}18`);
  streakGrad.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = streakGrad;
  ctx.fillRect(0, flareY - 3, width, 6);
  ctx.restore();
}

function drawVolumetricLightShafts(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  t: number,
  resolvedEra: Exclude<EraRealmId, "auto">,
  voiceEnergy: number
) {
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  for (let i = 0; i < 3; i++) {
    const baseX = width * (0.16 + i * 0.3) + Math.sin(t * 0.45 + i) * 35;
    const grad = ctx.createLinearGradient(baseX - 90, 0, baseX + 180, height * 0.9);
    const alpha = 0.06 + voiceEnergy * 0.045 + Math.sin(t * 1.1 + i) * 0.015;
    if (resolvedEra === "chinese_palace") {
      grad.addColorStop(0, `rgba(251, 146, 60, ${alpha})`);
    } else if (resolvedEra === "celestial_heaven") {
      grad.addColorStop(0, `rgba(186, 230, 253, ${alpha * 1.25})`);
    } else if (resolvedEra === "ancient_khmer") {
      grad.addColorStop(0, `rgba(253, 224, 71, ${alpha * 1.15})`);
    } else {
      grad.addColorStop(0, `rgba(34, 211, 238, ${alpha * 1.2})`);
    }
    grad.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(baseX - 60, 0);
    ctx.lineTo(baseX + 85, 0);
    ctx.lineTo(baseX + 320, height);
    ctx.lineTo(baseX + 60, height);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawAnamorphicCinemaBars(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  matteH: number
) {
  if (matteH <= 0) return;
  ctx.save();
  ctx.fillStyle = "#020409";
  ctx.fillRect(0, 0, width, matteH);
  ctx.fillRect(0, height - matteH, width, matteH);

  // Ultra-thin subtle cinema frame border
  ctx.fillStyle = "rgba(103, 232, 249, 0.14)";
  ctx.fillRect(0, matteH, width, 1);
  ctx.fillRect(0, height - matteH - 1, width, 1);
  ctx.restore();
}

interface RenderBeatParams {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  cinemaFormat: CinemaFormat;
  t: number;
  duration: number;
  scene: Scene;
  choreography: SceneVideoChoreography;
  resolvedEra: Exclude<EraRealmId, "auto">;
  lockedIdentity?: CharacterIdentityProfile;
  backdropImg: HTMLImageElement;
  blurredBackdrop: HTMLCanvasElement;
  featheredActor: HTMLCanvasElement;
  companionActor?: HTMLCanvasElement | null;
  companionShadow?: HTMLCanvasElement | null;
  logoImg: HTMLImageElement | null;
  brandConfig: BrandConfig;
  channelData: Float32Array;
  sampleRate: number;
  particles: Array<{ x: number; y: number; size: number; speed: number; driftPhase: number; isAccent: boolean }>;
}

function renderCinemaSceneFrame(p: RenderBeatParams) {
  const {
    ctx,
    width,
    height,
    cinemaFormat,
    t,
    duration,
    scene,
    choreography,
    resolvedEra,
    lockedIdentity,
    backdropImg,
    blurredBackdrop,
    featheredActor,
    companionActor,
    companionShadow,
    logoImg,
    brandConfig,
    channelData,
    sampleRate,
    particles
  } = p;

  const isVertical = cinemaFormat === "vertical_916";
  const isAnamorphic = cinemaFormat === "anamorphic_239";
  const matteH = isAnamorphic ? Math.round(height * 0.088) : 0;

  const progress = Math.max(0, Math.min(1, t / Math.max(0.1, duration)));
  const char = getCharacter(scene.characterId);
  const eraPresetInfo =
    ERA_REALM_PRESETS.find((e) => e.id === resolvedEra) || ERA_REALM_PRESETS[0];

  const sampleCenter = Math.floor(t * sampleRate);
  const windowSize = Math.floor(sampleRate * 0.035);
  let rmsSum = 0;
  let count = 0;
  for (
    let s = Math.max(0, sampleCenter - windowSize);
    s < Math.min(channelData.length, sampleCenter + windowSize);
    s += 4
  ) {
    rmsSum += channelData[s] * channelData[s];
    count++;
  }
  const voiceEnergy = count > 0 ? Math.min(1, Math.sqrt(rmsSum / count) * 5.0) : 0;

  const framing = choreography.shotFraming || "medium_closeup";

  // Multi-Shot Camera Curve
  let dofBlurMix = 0;
  let camZoom = 1.05;
  let camPanX = 0;
  let camPanY = 0;
  let actorZoomMul = 1.0;

  if (progress < 0.18) {
    const b = progress / 0.18;
    dofBlurMix = b * 0.35;
    camZoom = 1.02 + b * 0.08;
    camPanX = (0.5 - b) * width * 0.045;
    actorZoomMul = 0.93 + b * 0.07;
  } else if (progress < 0.82) {
    const b = (progress - 0.18) / 0.64;
    dofBlurMix = framing === "wide_palace" ? 0.22 : 0.38 + Math.sin(b * Math.PI) * 0.55;
    camZoom = 1.1 + b * 0.12;
    camPanY = framing === "hero_low_angle" ? (0.4 - b) * height * 0.04 : -b * height * 0.025;
    actorZoomMul = (framing === "wide_palace" ? 0.92 : 1.02) + Math.sin(b * Math.PI) * 0.1;
  } else {
    const b = (progress - 0.82) / 0.18;
    dofBlurMix = 0.35 * (1 - b);
    camZoom = 1.22 - b * 0.14;
    camPanX = b * width * 0.035;
    actorZoomMul = 1.0 - b * 0.05;
  }

  // 1. Sharp Architecture Backdrop + Shallow DOF Bokeh Blend
  ctx.save();
  ctx.fillStyle = "#040711";
  ctx.fillRect(0, 0, width, height);

  const coverRatio =
    Math.max(width / Math.max(1, backdropImg.naturalWidth), height / Math.max(1, backdropImg.naturalHeight)) *
    camZoom;
  const drawBgW = backdropImg.naturalWidth * coverRatio;
  const drawBgH = backdropImg.naturalHeight * coverRatio;
  const bgX = (width - drawBgW) / 2 + camPanX;
  const bgY = (height - drawBgH) / 2 + camPanY;

  ctx.globalAlpha = 0.94;
  ctx.drawImage(backdropImg, bgX, bgY, drawBgW, drawBgH);

  if (dofBlurMix > 0.05) {
    ctx.globalAlpha = Math.min(0.88, dofBlurMix);
    ctx.drawImage(blurredBackdrop, bgX, bgY, drawBgW, drawBgH);
  }
  ctx.restore();

  // 2. Era Atmospheric Color Grading & Volumetric Light Shafts
  const auraHex =
    choreography.auraColor ||
    (resolvedEra === "chinese_palace"
      ? "#F59E0B"
      : resolvedEra === "celestial_heaven"
      ? "#67E8F9"
      : resolvedEra === "ancient_khmer"
      ? "#FACC15"
      : "#22D3EE");

  drawVolumetricLightShafts(ctx, width, height, t, resolvedEra, voiceEnergy);
  if (isAnamorphic || framing === "hero_low_angle") {
    drawAnamorphicFlare(ctx, width, height, t, auraHex, voiceEnergy);
  }

  ctx.save();
  const atmGrad = ctx.createRadialGradient(
    width * 0.5,
    height * 0.38,
    width * 0.1,
    width * 0.5,
    height * 0.5,
    width * 0.8
  );
  if (resolvedEra === "chinese_palace") {
    atmGrad.addColorStop(0, `rgba(251, 146, 60, ${0.12 + voiceEnergy * 0.1})`);
    atmGrad.addColorStop(1, "rgba(8, 4, 10, 0.76)");
  } else if (resolvedEra === "celestial_heaven") {
    atmGrad.addColorStop(0, `rgba(186, 230, 253, ${0.18 + voiceEnergy * 0.12})`);
    atmGrad.addColorStop(1, "rgba(4, 9, 24, 0.7)");
  } else if (resolvedEra === "ancient_khmer") {
    atmGrad.addColorStop(0, `rgba(253, 224, 71, ${0.15 + voiceEnergy * 0.11})`);
    atmGrad.addColorStop(1, "rgba(5, 6, 12, 0.76)");
  } else {
    atmGrad.addColorStop(0, `rgba(34, 211, 238, ${0.18 + voiceEnergy * 0.13})`);
    atmGrad.addColorStop(1, "rgba(4, 7, 17, 0.78)");
  }
  ctx.fillStyle = atmGrad;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();

  // 3. Multi-Character Staging (Two-Shot or Over-Shoulder + Primary Speaker, bottom-grounded)
  const activeGesture: ActingGesture = choreography.actingGesture || "sampeah_bow";

  const baseActorH = height * (isVertical ? 0.72 : 0.88) * actorZoomMul;
  const actorAspect = featheredActor.width / Math.max(1, featheredActor.height);
  const actorW = Math.min(width * 0.86, baseActorH * actorAspect);
  const actorH = actorW / Math.max(0.1, actorAspect);

  // Rule-of-thirds positioning when co-star is present in wide or over-shoulder shots
  let stageCenterX = width * 0.5;
  if (!isVertical && companionActor) {
    if (framing === "wide_palace") stageCenterX = width * 0.64;
    else if (framing === "dramatic_over_shoulder") stageCenterX = width * 0.6;
  }
  const groundBottomY = height - matteH;

  // Draw Companion Listener in Wide Two-Shot grounded flush bottom
  if (!isVertical && companionActor && framing === "wide_palace") {
    ctx.save();
    const compH = actorH * 0.88;
    const compW = compH * (companionActor.width / Math.max(1, companionActor.height));
    const compX = width * 0.32;
    const compTopY = groundBottomY - compH;
    ctx.globalAlpha = 0.88;
    ctx.drawImage(companionActor, compX - compW / 2, compTopY, compW, compH);
    ctx.restore();
  }

  // Smooth grounded cinema dolly/pan (zero bounce or vertical floating)
  const gestureX = (progress - 0.5) * 14 * (activeGesture === "martial_sword" ? 1.3 : 0.6);
  const actorTopY = groundBottomY - actorH;

  // Rim-light aura separating speaker from background
  ctx.save();
  const rimGrad = ctx.createRadialGradient(
    stageCenterX + gestureX,
    actorTopY + actorH * 0.35,
    actorW * 0.1,
    stageCenterX + gestureX,
    actorTopY + actorH * 0.42,
    actorW * 0.58
  );
  rimGrad.addColorStop(0, `${auraHex}38`);
  rimGrad.addColorStop(0.55, `${auraHex}14`);
  rimGrad.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = rimGrad;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();

  // Primary Speaking Actor (grounded flush bottom)
  ctx.save();
  const entryAlpha = progress < 0.08 ? progress / 0.08 : 1;
  ctx.globalAlpha = entryAlpha;
  ctx.drawImage(featheredActor, stageCenterX + gestureX - actorW / 2, actorTopY, actorW, actorH);
  ctx.restore();

  // Foreground Darkened Defocused Listener Shoulder Silhouette on Over-Shoulder Shots
  if (!isVertical && companionShadow && framing === "dramatic_over_shoulder") {
    ctx.save();
    const shH = actorH * 1.1;
    const shW = shH * (companionShadow.width / Math.max(1, companionShadow.height));
    const shX = width * 0.16;
    const shTopY = groundBottomY - shH * 0.82;
    ctx.globalAlpha = 0.85;
    ctx.drawImage(companionShadow, shX - shW / 2, shTopY, shW, shH);
    ctx.restore();
  }

  // 4. Foreground Atmospheric Particles
  ctx.save();
  for (const pt of particles) {
    const fallDir = resolvedEra === "chinese_palace" ? 1 : -1;
    const py = ((pt.y + fallDir * progress * pt.speed * 3.8) % 1 + 1) % 1;
    const px = (pt.x + Math.sin(progress * Math.PI * 2 + pt.driftPhase) * 0.03 + 1) % 1;

    if (resolvedEra === "chinese_palace") {
      ctx.fillStyle = pt.isAccent ? "rgba(253, 186, 116, 0.82)" : "rgba(251, 207, 232, 0.78)";
      ctx.beginPath();
      ctx.ellipse(px * width, py * height, pt.size * 1.4, pt.size * 0.7, pt.driftPhase + t, 0, Math.PI * 2);
      ctx.fill();
    } else if (resolvedEra === "ancient_khmer") {
      ctx.fillStyle = pt.isAccent ? "rgba(253, 224, 71, 0.82)" : "rgba(251, 191, 36, 0.6)";
      ctx.beginPath();
      ctx.arc(px * width, py * height, pt.size * (0.85 + voiceEnergy * 0.3), 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = pt.isAccent ? "rgba(253, 224, 71, 0.75)" : "rgba(103, 232, 249, 0.8)";
      ctx.beginPath();
      ctx.arc(px * width, py * height, pt.size * (0.8 + voiceEnergy * 0.35), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  // 5. Anamorphic 2.39:1 Theatrical Letterbox Matte Bars (drawn BEFORE crisp subtitles & top badge)
  drawAnamorphicCinemaBars(ctx, width, height, matteH);

  // 6. Minimalist Cinema Top Brand & Era Tag
  ctx.save();
  const topFade = progress < 0.25 ? 0.92 : 0.62;
  ctx.globalAlpha = topFade;
  const topOffset = matteH + 14;
  ctx.font = "600 12px 'Cinzel Decorative', 'Moulpali', serif";
  const topBadge = `${brandConfig.brandName || "J.K STUDIOAI"} • ${eraPresetInfo.khmerName} • ${lockedIdentity?.faceLockCode || char.id.toUpperCase()}`;
  const badgeW = Math.min(width - 60, ctx.measureText(topBadge).width + 24);
  ctx.fillStyle = "rgba(4, 7, 17, 0.62)";
  ctx.beginPath();
  ctx.roundRect(22, topOffset, badgeW, 28, 8);
  ctx.fill();
  ctx.fillStyle = "#E2E8F0";
  ctx.fillText(topBadge, 34, topOffset + 18, badgeW - 20);

  if (logoImg && brandConfig.showWatermark) {
    ctx.globalAlpha = brandConfig.logoOpacity * 0.88;
    ctx.beginPath();
    ctx.roundRect(width - 66, topOffset - 2, 42, 42, 10);
    ctx.clip();
    ctx.drawImage(logoImg, width - 66, topOffset - 2, 42, 42);
  }
  ctx.restore();

  // 7. Sleek Modern Cinema Subtitles (positioned cleanly above bottom letterbox bar)
  ctx.save();
  ctx.font = `700 ${isVertical ? 27 : 24}px 'Cormorant Garamond', 'Moulpali', serif`;
  ctx.textAlign = "center";
  const maxSubW = width * (isVertical ? 0.86 : 0.78);
  const lines = wrapKhmerLines(ctx, scene.text, maxSubW).slice(0, 3);
  const lineH = isVertical ? 38 : 34;
  const subBottom = height - matteH - (isVertical ? 70 : 22);
  const subTop = subBottom - lines.length * lineH;

  if (!isAnamorphic) {
    const botScrim = ctx.createLinearGradient(0, subTop - 54, 0, height);
    botScrim.addColorStop(0, "rgba(4, 7, 17, 0)");
    botScrim.addColorStop(0.55, "rgba(4, 7, 17, 0.62)");
    botScrim.addColorStop(1, "rgba(4, 7, 17, 0.88)");
    ctx.fillStyle = botScrim;
    ctx.fillRect(0, subTop - 54, width, height - (subTop - 54));
  }

  const speakerPillText = `${char.khmerName} • ${scene.emotion || "ធម្មជាតិ"}`;
  ctx.font = "bold 13px 'Cinzel Decorative', 'Moul', serif";
  const pillW = ctx.measureText(speakerPillText).width + 26;
  ctx.fillStyle = "rgba(8, 18, 40, 0.86)";
  ctx.strokeStyle = auraHex;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect((width - pillW) / 2, subTop - 34, pillW, 24, 8);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#FDE047";
  ctx.fillText(speakerPillText, width / 2, subTop - 17);

  ctx.font = `700 ${isVertical ? 27 : 24}px 'Cormorant Garamond', 'Moulpali', serif`;
  lines.forEach((line, idx) => {
    const yPos = subTop + idx * lineH + 20;
    ctx.lineJoin = "round";
    ctx.lineWidth = 5.2;
    ctx.strokeStyle = "rgba(3, 6, 14, 0.94)";
    ctx.strokeText(line, width / 2, yPos);

    const lineStart = idx / Math.max(1, lines.length);
    const isSpeakingLine = progress >= lineStart && progress < (idx + 1) / Math.max(1, lines.length);
    ctx.fillStyle = isSpeakingLine ? "#FFFFFF" : "#CBD5E1";
    ctx.fillText(line, width / 2, yPos);
  });
  ctx.restore();

  // 8. Opening & Closing Dust-Dissolve Transition Wipe
  if (progress < 0.13) {
    drawDustDissolveWipe(ctx, width, height, progress / 0.13, auraHex);
  } else if (progress > 0.91) {
    drawDustDissolveWipe(ctx, width, height, (progress - 0.91) / 0.09, auraHex);
  }
}

function formatToCinemaDimensions(cinemaFormat: CinemaFormat): { width: number; height: number } {
  if (cinemaFormat === "vertical_916") return { width: 720, height: 1280 };
  return { width: 1280, height: 720 };
}

export async function generateCharacterSceneVideo(params: {
  scene: Scene;
  brandConfig: BrandConfig;
  fluxStyle?: FluxVideoStyle;
  eraRealm?: EraRealmId;
  characterBible?: Record<string, CharacterIdentityProfile>;
  storyTitle?: string;
  storySynopsis?: string;
  aspectRatio?: "16:9" | "9:16";
  cinemaFormat?: CinemaFormat;
  studioPreset?: StudioMasterPreset;
  customMusicFile?: File | null;
  onProgress?: (pct: number, status: string) => void;
}): Promise<GeneratedSceneVideoResult> {
  const {
    scene,
    brandConfig,
    fluxStyle = "flux_infinity",
    eraRealm = "auto",
    characterBible,
    storyTitle,
    storySynopsis,
    aspectRatio = "16:9",
    cinemaFormat = aspectRatio === "9:16" ? "vertical_916" : "anamorphic_239",
    studioPreset = STUDIO_PRESETS.cinematic,
    customMusicFile,
    onProgress
  } = params;

  const char = getCharacter(scene.characterId);
  const activeBible = characterBible || createDefaultCharacterBible();
  const lockedIdentity = activeBible[scene.characterId];

  onProgress?.(
    10,
    `កំពុងចាក់សោមុខមាត់តួអង្គ ${char.khmerName} (${lockedIdentity?.faceLockCode || char.id}) និងដឹកនាំកាមេរ៉ាភាពយន្ត...`
  );

  const dirRes = await fetch("/api/ai/direct-scene-video", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      text: scene.text,
      characterId: scene.characterId,
      emotion: scene.emotion,
      fluxStyle,
      eraRealm,
      characterIdentity: lockedIdentity,
      storyTitle,
      storySynopsis,
      selectedModel: getStoredAiEngine()
    })
  });

  if (!dirRes.ok) {
    const errJson = await dirRes.json().catch(() => ({}));
    throw new Error(errJson.message || errJson.error || "AI Director request failed");
  }

  const choreography: SceneVideoChoreography = await dirRes.json();
  const resolvedEra: Exclude<EraRealmId, "auto"> =
    eraRealm !== "auto"
      ? eraRealm
      : choreography.eraRealm || lockedIdentity?.eraCostume || "ancient_khmer";

  onProgress?.(28, `កំពុងសំយោគសំឡេងតួអង្គ ${char.khmerName} 96kbps...`);

  let audioUrl = scene.audioUrl;
  let audioBlob = scene.audioBlob;
  let duration = scene.duration;

  if (!audioUrl || !audioBlob) {
    const synth = await synthesizeSceneAudio(scene, studioPreset);
    audioUrl = synth.audioUrl;
    audioBlob = synth.audioBlob;
    duration = synth.duration;
  }

  const safeDuration = Math.max(3.2, Math.min(28.0, duration || 4.0));
  onProgress?.(44, "កំពុងរៀបចំឆាកភាពយន្ត 2.39:1 និងប្រព័ន្ធសំឡេងហ្គង/ភ្លេងភាពយន្ត...");

  const backdropSrc = getEraBackdropUrl(resolvedEra);
  const portraitSrc = getCharacterPortraitUrl(scene.characterId, resolvedEra, activeBible);

  const [backdropImg, portraitImg, logoImg] = await Promise.all([
    loadImage(backdropSrc),
    loadImage(portraitSrc),
    brandConfig.logoUrl ? loadImage(brandConfig.logoUrl).catch(() => null) : Promise.resolve(null)
  ]);

  const featheredActor = createFeatheredActorCanvas(portraitImg);
  const blurredBackdrop = createBlurredBackdropCanvas(backdropImg);

  const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
  const arrayBuf = await audioBlob.arrayBuffer();
  const decodedBuffer = await audioCtx.decodeAudioData(arrayBuf.slice(0));
  const channelData = decodedBuffer.getChannelData(0);
  const sampleRate = decodedBuffer.sampleRate;

  const { width, height } = formatToCinemaDimensions(cinemaFormat);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    await audioCtx.close();
    throw new Error("Could not initialize 2D video rendering context");
  }

  const audioDest = audioCtx.createMediaStreamDestination();
  const bufferSource = audioCtx.createBufferSource();
  bufferSource.buffer = decodedBuffer;
  bufferSource.connect(audioDest);

  const audioEpoch = audioCtx.currentTime + 0.05;
  let audioBed: { stop: () => void } | null = null;
  if (customMusicFile) {
    try {
      audioBed = await attachUploadedAudioBed({
        audioCtx,
        targetNode: audioDest,
        file: customMusicFile,
        startEpoch: audioEpoch,
        totalDurationSec: safeDuration,
        baseGain: 0.36,
        duckedGain: 0.14,
        speechWindows: [{ startSec: 0, endSec: decodedBuffer.duration }]
      });
    } catch {
      audioBed = null;
    }
  }

  const canvasStream = canvas.captureStream(30);
  const combinedStream = new MediaStream([
    ...canvasStream.getVideoTracks(),
    ...audioDest.stream.getAudioTracks()
  ]);

  const mimeType = MediaRecorder.isTypeSupported("video/webm;codecs=vp9,opus")
    ? "video/webm;codecs=vp9,opus"
    : MediaRecorder.isTypeSupported("video/webm;codecs=vp8,opus")
    ? "video/webm;codecs=vp8,opus"
    : "video/webm";

  const recorder = new MediaRecorder(combinedStream, {
    mimeType,
    videoBitsPerSecond: 10_000_000
  });

  const chunks: Blob[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };

  const particles = Array.from({ length: 76 }, (_, idx) => ({
    x: ((idx * 173) % 1000) / 1000,
    y: ((idx * 317) % 1000) / 1000,
    size: 2.0 + (idx % 5) * 1.25,
    speed: 0.035 + (idx % 7) * 0.018,
    driftPhase: idx * 0.7,
    isAccent: idx % 3 === 0
  }));

  const eraPresetInfo =
    ERA_REALM_PRESETS.find((e) => e.id === resolvedEra) || ERA_REALM_PRESETS[0];

  onProgress?.(55, "កំពុងថត និងបង្កើតវីដេអូភាពយន្តតួអង្គកម្រិតខ្ពស់...");

  const videoBlob = await new Promise<Blob>((resolve, reject) => {
    let finished = false;

    recorder.onstop = () => {
      audioBed?.stop();
      const blob = new Blob(chunks, { type: "video/webm" });
      if (blob.size === 0) {
        reject(new Error("Video synthesis produced an empty file"));
      } else {
        resolve(blob);
      }
    };
    recorder.onerror = (ev: any) => {
      audioBed?.stop();
      reject(new Error(ev?.error?.message || "MediaRecorder failed during video synthesis"));
    };

    const drawAt = (localT: number) => {
      renderCinemaSceneFrame({
        ctx,
        width,
        height,
        cinemaFormat,
        t: localT,
        duration: safeDuration,
        scene,
        choreography,
        resolvedEra,
        lockedIdentity,
        backdropImg,
        blurredBackdrop,
        featheredActor,
        logoImg,
        brandConfig,
        channelData,
        sampleRate,
        particles
      });
    };

    drawAt(0);
    recorder.start(100);
    bufferSource.start(audioEpoch);

    const tick = () => {
      if (finished) return;
      const elapsedSec = Math.max(0, audioCtx.currentTime - audioEpoch);
      const pct = Math.min(96, 55 + Math.round((elapsedSec / safeDuration) * 41));
      onProgress?.(
        pct,
        `កំពុង Render ឈុតភាពយន្ត ${char.khmerName} (${eraPresetInfo.khmerName})... ${Math.min(100, Math.round((elapsedSec / safeDuration) * 100))}%`
      );

      if (elapsedSec >= safeDuration) {
        finished = true;
        drawAt(safeDuration);
        setTimeout(() => {
          if (recorder.state !== "inactive") recorder.stop();
        }, 120);
        return;
      }

      drawAt(elapsedSec);
      requestAnimationFrame(tick);
    };

    requestAnimationFrame(tick);
  }).finally(() => {
    audioCtx.close().catch(() => {});
  });

  const videoUrl = URL.createObjectURL(videoBlob);
  onProgress?.(100, `បង្កើតវីដេអូភាពយន្តតួអង្គ ${char.khmerName} ជោគជ័យ ១០០%!`);

  return {
    videoUrl,
    videoBlob,
    audioUrl,
    audioBlob,
    duration: safeDuration,
    choreography
  };
}

/**
 * Generates ONE complete Blockbuster Feature Film (.WebM):
 * - 2.8s Theatrical Opening Title & Starring Cast Sequence + Gong Impact Drop
 * - Multi-Scene Sequential Drama with Multi-Character Two-Shot / Over-Shoulder Staging
 * - Dust-Dissolve Transition Wipes + Shimmer Whoosh SFX between cuts
 * - Evolving Cinema Film Score with Speech Sidechain Ducking
 * - 2.4s Closing Theatrical End Credits & Copyright Card
 */
export async function generateFullStoryMovieVideo(params: {
  project: StoryProject;
  brandConfig: BrandConfig;
  fluxStyle?: FluxVideoStyle;
  aspectRatio?: "16:9" | "9:16";
  cinemaFormat?: CinemaFormat;
  studioPreset?: StudioMasterPreset;
  customMusicFile?: File | null;
  onProgress?: (pct: number, status: string) => void;
}): Promise<GeneratedFullMovieResult> {
  const {
    project,
    brandConfig,
    fluxStyle = "flux_infinity",
    aspectRatio = "16:9",
    cinemaFormat = aspectRatio === "9:16" ? "vertical_916" : "anamorphic_239",
    studioPreset = STUDIO_PRESETS.cinematic,
    customMusicFile,
    onProgress
  } = params;

  const validScenes = project.scenes.filter((s) => s.text.trim().length > 0);
  if (validScenes.length === 0) {
    throw new Error("សូមបញ្ចូលអត្ថបទសន្ទនាយ៉ាងតិច ១ ឈុតដើម្បីបង្កើតភាពយន្តខ្នាតធំ!");
  }

  const activeBible = project.characterBible || createDefaultCharacterBible();
  const eraRealm = project.eraRealm || "auto";

  onProgress?.(5, `កំពុងរៀបចំផលិតភាពយន្តខ្នាតធំ (${validScenes.length} ឈុត) & ចាក់សោតួអង្គ...`);

  const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();

  interface PreparedScene {
    scene: Scene;
    choreography: SceneVideoChoreography;
    resolvedEra: Exclude<EraRealmId, "auto">;
    duration: number;
    startSec: number;
    audioUrl: string;
    audioBlob: Blob;
    decodedBuffer: AudioBuffer;
    channelData: Float32Array;
    sampleRate: number;
    backdropImg: HTMLImageElement;
    blurredBackdrop: HTMLCanvasElement;
    featheredActor: HTMLCanvasElement;
    companionActor: HTMLCanvasElement | null;
    companionShadow: HTMLCanvasElement | null;
  }

  const imageCache = new Map<string, HTMLImageElement>();
  const featheredCache = new Map<string, HTMLCanvasElement>();
  const shadowCache = new Map<string, HTMLCanvasElement>();
  const blurredCache = new Map<string, HTMLCanvasElement>();

  const loadCachedImg = async (url: string): Promise<HTMLImageElement> => {
    const existing = imageCache.get(url);
    if (existing) return existing;
    const loaded = await loadImage(url);
    imageCache.set(url, loaded);
    return loaded;
  };

  const titleIntroDuration = 2.8;
  const creditsOutroDuration = 2.4;
  let timelineCursor = titleIntroDuration;
  const prepared: PreparedScene[] = [];
  const updatedScenesMap = new Map<string, Scene>();
  const chapters: MovieChapterMarker[] = [];
  const castNames = new Set<string>();

  for (let i = 0; i < validScenes.length; i++) {
    const sc = validScenes[i];
    const char = getCharacter(sc.characterId);
    castNames.add(char.khmerName);
    const lockedIdentity = activeBible[sc.characterId];
    const basePct = 8 + Math.round((i / validScenes.length) * 42);

    onProgress?.(
      basePct,
      `កំពុងដឹកនាំឈុតទី ${i + 1}/${validScenes.length} (${char.khmerName}) & សំយោគសំឡេង...`
    );

    let choreography = sc.videoChoreography;
    if (!choreography) {
      const dirRes = await fetch("/api/ai/direct-scene-video", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: sc.text,
          characterId: sc.characterId,
          emotion: sc.emotion,
          fluxStyle,
          eraRealm,
          characterIdentity: lockedIdentity,
          storyTitle: project.title,
          storySynopsis: project.synopsis,
          selectedModel: getStoredAiEngine()
        })
      });
      if (!dirRes.ok) {
        const errJson = await dirRes.json().catch(() => ({}));
        throw new Error(errJson.message || errJson.error || `AI Director failed on scene ${i + 1}`);
      }
      choreography = (await dirRes.json()) as SceneVideoChoreography;
    }

    // Alternate natural cinema shot framings across scenes for true film pacing
    if (!choreography.shotFraming) {
      const cycle: Array<SceneVideoChoreography["shotFraming"]> = [
        "wide_palace",
        "medium_closeup",
        "dramatic_over_shoulder",
        "hero_low_angle"
      ];
      choreography = { ...choreography, shotFraming: cycle[i % cycle.length] };
    }

    const resolvedEra: Exclude<EraRealmId, "auto"> =
      eraRealm !== "auto"
        ? eraRealm
        : choreography.eraRealm || lockedIdentity?.eraCostume || "ancient_khmer";

    let audioUrl = sc.audioUrl;
    let audioBlob = sc.audioBlob;
    let duration = sc.duration;
    if (!audioUrl || !audioBlob) {
      const synth = await synthesizeSceneAudio(sc, studioPreset);
      audioUrl = synth.audioUrl;
      audioBlob = synth.audioBlob;
      duration = synth.duration;
    }

    const arrBuf = await audioBlob.arrayBuffer();
    const decodedBuffer = await audioCtx.decodeAudioData(arrBuf.slice(0));
    const safeDur = Math.max(2.8, Math.min(28.0, decodedBuffer.duration || duration || 3.8));

    const backdropSrc = getEraBackdropUrl(resolvedEra);
    const portraitSrc = getCharacterPortraitUrl(sc.characterId, resolvedEra, activeBible);

    // Find companion character from adjacent scene for two-shots & over-shoulder framing
    const adjacent =
      validScenes.find((other, oIdx) => oIdx !== i && other.characterId !== sc.characterId) || null;
    const compPortraitSrc = adjacent
      ? getCharacterPortraitUrl(adjacent.characterId, resolvedEra, activeBible)
      : null;

    const [backdropImg, portraitImg, compImg] = await Promise.all([
      loadCachedImg(backdropSrc),
      loadCachedImg(portraitSrc),
      compPortraitSrc ? loadCachedImg(compPortraitSrc) : Promise.resolve(null)
    ]);

    let featheredActor = featheredCache.get(portraitSrc);
    if (!featheredActor) {
      featheredActor = createFeatheredActorCanvas(portraitImg, false);
      featheredCache.set(portraitSrc, featheredActor);
    }

    let companionActor: HTMLCanvasElement | null = null;
    let companionShadow: HTMLCanvasElement | null = null;
    if (compImg && compPortraitSrc) {
      companionActor = featheredCache.get(compPortraitSrc) || createFeatheredActorCanvas(compImg, false);
      featheredCache.set(compPortraitSrc, companionActor);

      companionShadow = shadowCache.get(compPortraitSrc) || createFeatheredActorCanvas(compImg, true);
      shadowCache.set(compPortraitSrc, companionShadow);
    }

    let blurredBackdrop = blurredCache.get(backdropSrc);
    if (!blurredBackdrop) {
      blurredBackdrop = createBlurredBackdropCanvas(backdropImg);
      blurredCache.set(backdropSrc, blurredBackdrop);
    }

    chapters.push({
      sceneId: sc.id,
      index: i + 1,
      characterName: char.khmerName,
      startSec: timelineCursor,
      duration: safeDur
    });

    prepared.push({
      scene: sc,
      choreography,
      resolvedEra,
      duration: safeDur,
      startSec: timelineCursor,
      audioUrl,
      audioBlob,
      decodedBuffer,
      channelData: decodedBuffer.getChannelData(0),
      sampleRate: decodedBuffer.sampleRate,
      backdropImg,
      blurredBackdrop,
      featheredActor,
      companionActor,
      companionShadow
    });

    updatedScenesMap.set(sc.id, {
      ...sc,
      audioUrl,
      audioBlob,
      duration: safeDur,
      videoDirectorNote: choreography.directorNoteKhmer,
      videoChoreography: choreography,
      videoStyle: fluxStyle
    });

    timelineCursor += safeDur;
  }

  const dramaEndSec = timelineCursor;
  const totalDuration = dramaEndSec + creditsOutroDuration;
  const logoImg = brandConfig.logoUrl
    ? await loadCachedImg(brandConfig.logoUrl).catch(() => null)
    : null;

  const { width, height } = formatToCinemaDimensions(cinemaFormat);
  const isVertical = cinemaFormat === "vertical_916";
  const isAnamorphic = cinemaFormat === "anamorphic_239";
  const matteH = isAnamorphic ? Math.round(height * 0.088) : 0;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    await audioCtx.close();
    throw new Error("Could not initialize 2D movie canvas");
  }

  const audioDest = audioCtx.createMediaStreamDestination();
  const primaryEra = prepared[0].resolvedEra;
  const audioEpoch = audioCtx.currentTime + 0.08;

  let fullAudioBed: { stop: () => void } | null = null;
  if (customMusicFile) {
    try {
      fullAudioBed = await attachUploadedAudioBed({
        audioCtx,
        targetNode: audioDest,
        file: customMusicFile,
        startEpoch: audioEpoch,
        totalDurationSec: totalDuration,
        baseGain: 0.36,
        duckedGain: 0.13,
        speechWindows: prepared.map((ps) => ({
          startSec: ps.startSec,
          endSec: ps.startSec + ps.duration
        }))
      });
    } catch {
      fullAudioBed = null;
    }
  }
  if (!fullAudioBed && prepared.length === 0) {
    fullAudioBed = attachSilentAudioKeepAlive(audioCtx, audioDest, audioEpoch);
  }

  const canvasStream = canvas.captureStream(30);
  const combinedStream = new MediaStream([
    ...canvasStream.getVideoTracks(),
    ...audioDest.stream.getAudioTracks()
  ]);

  const mimeType = MediaRecorder.isTypeSupported("video/webm;codecs=vp9,opus")
    ? "video/webm;codecs=vp9,opus"
    : MediaRecorder.isTypeSupported("video/webm;codecs=vp8,opus")
    ? "video/webm;codecs=vp8,opus"
    : "video/webm";

  const recorder = new MediaRecorder(combinedStream, {
    mimeType,
    videoBitsPerSecond: 10_000_000
  });

  const chunks: Blob[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };

  const particles = Array.from({ length: 82 }, (_, idx) => ({
    x: ((idx * 173) % 1000) / 1000,
    y: ((idx * 317) % 1000) / 1000,
    size: 2.0 + (idx % 5) * 1.25,
    speed: 0.035 + (idx % 7) * 0.018,
    driftPhase: idx * 0.7,
    isAccent: idx % 3 === 0
  }));

  const castString = Array.from(castNames).join(" • ");

  const renderIntroTitleCard = (t: number) => {
    const pIntro = Math.min(1, t / titleIntroDuration);
    const introBg = prepared[0].backdropImg;
    const eraInfo =
      ERA_REALM_PRESETS.find((e) => e.id === primaryEra) || ERA_REALM_PRESETS[0];

    ctx.save();
    ctx.fillStyle = "#040711";
    ctx.fillRect(0, 0, width, height);

    const zoom = 1.04 + pIntro * 0.1;
    const coverRatio =
      Math.max(width / Math.max(1, introBg.naturalWidth), height / Math.max(1, introBg.naturalHeight)) *
      zoom;
    const bw = introBg.naturalWidth * coverRatio;
    const bh = introBg.naturalHeight * coverRatio;
    ctx.globalAlpha = 0.78;
    ctx.drawImage(introBg, (width - bw) / 2, (height - bh) / 2, bw, bh);

    const grad = ctx.createRadialGradient(width / 2, height / 2, 40, width / 2, height / 2, width * 0.72);
    grad.addColorStop(0, "rgba(4,7,17,0.4)");
    grad.addColorStop(1, "rgba(4,7,17,0.92)");
    ctx.globalAlpha = 1;
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    drawVolumetricLightShafts(ctx, width, height, t, primaryEra, 0.42);
    drawAnamorphicFlare(ctx, width, height, t, "#FACC15", Math.sin(pIntro * Math.PI));

    ctx.textAlign = "center";
    ctx.globalAlpha = Math.min(1, pIntro * 2.4);

    ctx.font = "700 13px 'Cinzel Decorative', 'Moulpali', serif";
    ctx.fillStyle = "#67E8F9";
    ctx.fillText(
      `${brandConfig.brandName || "J.K STUDIOAI"} PRESENTS • ${eraInfo.khmerName}`,
      width / 2,
      height * 0.33
    );

    ctx.font = `bold ${isVertical ? 32 : 44}px 'Cinzel Decorative', 'Moul', serif`;
    ctx.fillStyle = "#FDE047";
    ctx.shadowColor = "rgba(250, 204, 21, 0.78)";
    ctx.shadowBlur = 22;
    ctx.fillText(project.title || "ភាពយន្ត AI", width / 2, height * 0.45, width * 0.84);

    ctx.shadowBlur = 0;
    ctx.font = `500 ${isVertical ? 16 : 19}px 'Cormorant Garamond', 'Moulpali', serif`;
    ctx.fillStyle = "#E2E8F0";
    ctx.fillText((project.synopsis || "").slice(0, 76), width / 2, height * 0.55, width * 0.8);

    ctx.font = `600 ${isVertical ? 14 : 15}px 'Cormorant Garamond', 'Moulpali', serif`;
    ctx.fillStyle = "#67E8F9";
    ctx.fillText(`សម្តែងដោយ៖ ${castString}`, width / 2, height * 0.65, width * 0.84);
    ctx.restore();

    drawAnamorphicCinemaBars(ctx, width, height, matteH);

    if (pIntro > 0.75) {
      drawDustDissolveWipe(ctx, width, height, (pIntro - 0.75) / 0.25, "#FACC15");
    }
  };

  const renderCreditsOutroCard = (localT: number) => {
    const pOut = Math.min(1, localT / creditsOutroDuration);
    const outroBg = prepared[prepared.length - 1].blurredBackdrop;

    ctx.save();
    ctx.fillStyle = "#020409";
    ctx.fillRect(0, 0, width, height);

    ctx.globalAlpha = Math.max(0.15, 0.55 * (1 - pOut * 0.8));
    const coverRatio = Math.max(width / outroBg.width, height / outroBg.height) * 1.08;
    const bw = outroBg.width * coverRatio;
    const bh = outroBg.height * coverRatio;
    ctx.drawImage(outroBg, (width - bw) / 2, (height - bh) / 2, bw, bh);

    ctx.globalAlpha = pOut < 0.75 ? 1 : Math.max(0, 1 - (pOut - 0.75) / 0.25);
    ctx.textAlign = "center";

    ctx.font = `bold ${isVertical ? 30 : 38}px 'Cinzel Decorative', 'Moul', serif`;
    ctx.fillStyle = "#FDE047";
    ctx.shadowColor = "rgba(250, 204, 21, 0.5)";
    ctx.shadowBlur = 16;
    ctx.fillText("ចប់ដោយបរិបូរណ៍", width / 2, height * 0.4);

    ctx.shadowBlur = 0;
    ctx.font = "600 16px 'Cormorant Garamond', 'Moulpali', serif";
    ctx.fillStyle = "#67E8F9";
    ctx.fillText(`តួអង្គសម្តែង៖ ${castString}`, width / 2, height * 0.51, width * 0.84);

    ctx.font = "500 14px 'Cormorant Garamond', 'Moulpali', serif";
    ctx.fillStyle = "#CBD5E1";
    ctx.fillText(
      brandConfig.copyrightNotice || "ផលិតដោយ J.K StudioAi Cinema Engine",
      width / 2,
      height * 0.6,
      width * 0.84
    );
    ctx.restore();

    drawAnamorphicCinemaBars(ctx, width, height, matteH);
  };

  onProgress?.(54, "កំពុងថតភាពយន្តខ្នាតធំពេញលេញ (Feature Film Render)...");

  const videoBlob = await new Promise<Blob>((resolve, reject) => {
    let finished = false;

    recorder.onstop = () => {
      fullAudioBed?.stop();
      const blob = new Blob(chunks, { type: "video/webm" });
      if (blob.size === 0) {
        reject(new Error("Full story movie rendering produced an empty file"));
      } else {
        resolve(blob);
      }
    };
    recorder.onerror = (ev: any) => {
      fullAudioBed?.stop();
      reject(new Error(ev?.error?.message || "MediaRecorder failed during movie render"));
    };

    renderIntroTitleCard(0);
    recorder.start(120);

    // Schedule every scene's real synthesized voiceover on the master audio timeline
    prepared.forEach((ps) => {
      const startAt = audioEpoch + ps.startSec;
      const src = audioCtx.createBufferSource();
      src.buffer = ps.decodedBuffer;
      src.connect(audioDest);
      src.start(startAt);
    });

    const tick = () => {
      if (finished) return;
      const elapsedSec = Math.max(0, audioCtx.currentTime - audioEpoch);
      const pct = Math.min(97, 54 + Math.round((elapsedSec / totalDuration) * 43));

      if (elapsedSec < titleIntroDuration) {
        onProgress?.(pct, `កំពុងថតបើកឆាកភាពយន្តខ្នាតធំ "${project.title}"...`);
        renderIntroTitleCard(elapsedSec);
      } else if (elapsedSec < dramaEndSec) {
        let activeScene = prepared[prepared.length - 1];
        let activeIdx = prepared.length - 1;
        for (let i = 0; i < prepared.length; i++) {
          if (
            elapsedSec >= prepared[i].startSec &&
            elapsedSec < prepared[i].startSec + prepared[i].duration
          ) {
            activeScene = prepared[i];
            activeIdx = i;
            break;
          }
        }
        const ch = getCharacter(activeScene.scene.characterId);
        onProgress?.(
          pct,
          `កំពុងថតឈុត ${activeIdx + 1}/${prepared.length} (${ch.khmerName})... ${Math.round((elapsedSec / totalDuration) * 100)}%`
        );

        renderCinemaSceneFrame({
          ctx,
          width,
          height,
          cinemaFormat,
          t: Math.max(0, elapsedSec - activeScene.startSec),
          duration: activeScene.duration,
          scene: activeScene.scene,
          choreography: activeScene.choreography,
          resolvedEra: activeScene.resolvedEra,
          lockedIdentity: activeBible[activeScene.scene.characterId],
          backdropImg: activeScene.backdropImg,
          blurredBackdrop: activeScene.blurredBackdrop,
          featheredActor: activeScene.featheredActor,
          companionActor: activeScene.companionActor,
          companionShadow: activeScene.companionShadow,
          logoImg,
          brandConfig,
          channelData: activeScene.channelData,
          sampleRate: activeScene.sampleRate,
          particles
        });
      } else if (elapsedSec < totalDuration) {
        onProgress?.(pct, "កំពុងថតបញ្ចប់ភាពយន្ត និងបង្ហាញបញ្ជីតួសម្តែង...");
        renderCreditsOutroCard(elapsedSec - dramaEndSec);
      } else {
        finished = true;
        renderCreditsOutroCard(creditsOutroDuration);
        setTimeout(() => {
          if (recorder.state !== "inactive") recorder.stop();
        }, 140);
        return;
      }

      requestAnimationFrame(tick);
    };

    requestAnimationFrame(tick);
  }).finally(() => {
    audioCtx.close().catch(() => {});
  });

  const videoUrl = URL.createObjectURL(videoBlob);
  onProgress?.(100, `បង្កើតភាពយន្តខ្នាតធំ (${prepared.length} ឈុត) ជោគជ័យ ១០០%!`);

  const updatedScenes = project.scenes.map((s) => updatedScenesMap.get(s.id) || s);
  return {
    videoUrl,
    videoBlob,
    totalDuration,
    updatedScenes,
    chapters
  };
}
