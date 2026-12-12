import {
  BrandConfig,
  TalkingObjectAnalysis,
  TalkingObjectEmotion
} from "../types";
import { STUDIO_PRESETS, synthesizeSceneAudio } from "./audio";
import { getStoredAiEngine } from "./aiRegistry";

export interface FaceRigRenderState {
  timeSec: number;
  mouthOpen: number; // 0..1
  mouthWidth: number; // 0.6..1.35
  blinkAmount: number; // 0..1
  lookX: number; // -1..1
  lookY: number; // -1..1
  bounce: number; // 0..1
  emotion: TalkingObjectEmotion;
}

export interface GeneratedTalkingObjectResult {
  videoUrl: string;
  videoBlob: Blob;
  mimeType: "video/webm";
  analysis: TalkingObjectAnalysis;
  spokenText: string;
  totalDuration: number;
}

export interface TalkingObjectRenderParams {
  imageDataUrl: string;
  analysis: TalkingObjectAnalysis;
  spokenText: string;
  voiceCharacterId: string;
  customAudioFile?: File | null;
  showSubtitles?: boolean;
  brandConfig: BrandConfig;
  onProgress?: (pct: number, msg: string) => void;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = (hex || "").replace("#", "").trim();
  if (!/^[0-9A-Fa-f]{6}$/.test(clean)) {
    return { r: 214, g: 207, b: 199 };
  }
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16)
  };
}

function shadeHex(hex: string, factor: number): string {
  const { r, g, b } = hexToRgb(hex);
  const adj = (c: number) => clamp(Math.round(c * factor), 0, 255);
  return `rgb(${adj(r)}, ${adj(g)}, ${adj(b)})`;
}

function mixHex(hexA: string, hexB: string, t: number): string {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  const k = clamp(t, 0, 1);
  const r = Math.round(a.r + (b.r - a.r) * k);
  const g = Math.round(a.g + (b.g - a.g) * k);
  const bl = Math.round(a.b + (b.b - a.b) * k);
  return `rgb(${r}, ${g}, ${bl})`;
}

export function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

export async function fileToOptimizedDataUrl(
  file: File,
  maxDim: number = 1280,
  quality: number = 0.92
): Promise<{ dataUrl: string; mimeType: string }> {
  const rawUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(rawUrl);
    const nw = img.naturalWidth || 1024;
    const nh = img.naturalHeight || 1024;
    const scale = Math.min(1, maxDim / Math.max(nw, nh));
    const w = Math.max(64, Math.round(nw * scale));
    const h = Math.max(64, Math.round(nh * scale));

    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas unavailable");
    ctx.drawImage(img, 0, 0, w, h);

    const mimeType = "image/jpeg";
    const dataUrl = canvas.toDataURL(mimeType, quality);
    return { dataUrl, mimeType };
  } finally {
    URL.revokeObjectURL(rawUrl);
  }
}

export async function analyzeTalkingObjectImage(
  file: File,
  prompt: string,
  dialogueText: string
): Promise<{ analysis: TalkingObjectAnalysis; imageDataUrl: string }> {
  const [{ dataUrl }, visionInput] = await Promise.all([
    fileToOptimizedDataUrl(file, 1280, 0.92),
    fileToOptimizedDataUrl(file, 512, 0.78)
  ]);

  const response = await fetch("/api/ai/analyze-talking-object", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      imageBase64: visionInput.dataUrl,
      mimeType: visionInput.mimeType,
      prompt: prompt.trim(),
      dialogueText: dialogueText.trim(),
      selectedModel: getStoredAiEngine()
    })
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err?.message || "មិនអាចវិភាគរូបភាពវត្ថុបានទេ");
  }

  const analysis = (await response.json()) as TalkingObjectAnalysis;
  return { analysis, imageDataUrl: dataUrl };
}

function drawRoundedTeethRow(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  edgeY: number,
  rowWidth: number,
  toothHeight: number,
  isUpper: boolean,
  count: number
) {
  if (toothHeight <= 1.2 || rowWidth <= 4) return;
  const toothW = rowWidth / count;
  ctx.save();
  for (let i = 0; i < count; i++) {
    const tx = centerX - rowWidth * 0.5 + i * toothW + 0.6;
    const tw = Math.max(2, toothW - 1.2);
    const radius = Math.min(tw * 0.36, toothHeight * 0.48, 5);
    const ty = isUpper ? edgeY : edgeY - toothHeight;

    ctx.beginPath();
    if (isUpper) {
      ctx.moveTo(tx, ty);
      ctx.lineTo(tx + tw, ty);
      ctx.lineTo(tx + tw, ty + toothHeight - radius);
      ctx.quadraticCurveTo(tx + tw, ty + toothHeight, tx + tw - radius, ty + toothHeight);
      ctx.lineTo(tx + radius, ty + toothHeight);
      ctx.quadraticCurveTo(tx, ty + toothHeight, tx, ty + toothHeight - radius);
      ctx.closePath();
    } else {
      ctx.moveTo(tx + radius, ty);
      ctx.lineTo(tx + tw - radius, ty);
      ctx.quadraticCurveTo(tx + tw, ty, tx + tw, ty + radius);
      ctx.lineTo(tx + tw, ty + toothHeight);
      ctx.lineTo(tx, ty + toothHeight);
      ctx.lineTo(tx, ty + radius);
      ctx.quadraticCurveTo(tx, ty, tx + radius, ty);
      ctx.closePath();
    }

    const grad = ctx.createLinearGradient(0, ty, 0, ty + toothHeight);
    if (isUpper) {
      grad.addColorStop(0, "#D6D3D1");
      grad.addColorStop(0.28, "#F8FAFC");
      grad.addColorStop(1, "#FFFFFF");
    } else {
      grad.addColorStop(0, "#FFFFFF");
      grad.addColorStop(0.75, "#F1F5F9");
      grad.addColorStop(1, "#CBD5E1");
    }
    ctx.fillStyle = grad;
    ctx.fill();
  }
  ctx.restore();
}

function drawSinglePixarEye(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  irisColor: string,
  rimColor: string,
  blinkAmount: number,
  lookX: number,
  lookY: number,
  emotion: TalkingObjectEmotion,
  isLeftEye: boolean
) {
  const r = Math.max(8, radius);

  // 1. Soft contact shadow on the real object surface beneath the eye socket
  ctx.save();
  const shadowGrad = ctx.createRadialGradient(cx, cy + r * 0.12, r * 0.68, cx, cy + r * 0.14, r * 1.32);
  shadowGrad.addColorStop(0, "rgba(15, 10, 8, 0.42)");
  shadowGrad.addColorStop(0.65, "rgba(15, 10, 8, 0.22)");
  shadowGrad.addColorStop(1, "rgba(15, 10, 8, 0)");
  ctx.fillStyle = shadowGrad;
  ctx.beginPath();
  ctx.arc(cx, cy + r * 0.1, r * 1.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 2. Sculpted outer socket rim matching the object material
  ctx.save();
  const socketGrad = ctx.createLinearGradient(cx, cy - r * 1.08, cx, cy + r * 1.08);
  socketGrad.addColorStop(0, shadeHex(rimColor, 0.72));
  socketGrad.addColorStop(0.5, rimColor);
  socketGrad.addColorStop(1, mixHex(rimColor, "#FFFFFF", 0.35));
  ctx.fillStyle = socketGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 1.07, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 3. Clip inside eye globe
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();

  // 3D spherical sclera shading (warm ceramic highlight top-left, cool subtle shadow rim)
  const scleraGrad = ctx.createRadialGradient(
    cx - r * 0.28,
    cy - r * 0.32,
    r * 0.1,
    cx + r * 0.1,
    cy + r * 0.15,
    r * 1.1
  );
  scleraGrad.addColorStop(0, "#FFFFFF");
  scleraGrad.addColorStop(0.62, "#F5F5F4");
  scleraGrad.addColorStop(0.88, "#D6D3D1");
  scleraGrad.addColorStop(1, "#A8A29E");
  ctx.fillStyle = scleraGrad;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

  // Subtle top eyelid cast shadow across upper eyeball
  const topLidShade = ctx.createLinearGradient(0, cy - r, 0, cy - r * 0.25);
  topLidShade.addColorStop(0, "rgba(15, 10, 8, 0.34)");
  topLidShade.addColorStop(1, "rgba(15, 10, 8, 0)");
  ctx.fillStyle = topLidShade;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 0.8);

  // 4. Iris & Pupil (gaze offset)
  const gazeShiftX = clamp(lookX, -1, 1) * r * 0.22;
  const gazeShiftY = clamp(lookY, -1, 1) * r * 0.16;
  const ix = cx + gazeShiftX;
  const iy = cy + gazeShiftY;
  const irisScale = emotion === "surprised" ? 0.42 : emotion === "excited" ? 0.48 : 0.46;
  const irisR = r * irisScale;

  // Iris outer limbal ring + gradient
  const irisGrad = ctx.createRadialGradient(ix, iy, irisR * 0.25, ix, iy, irisR);
  irisGrad.addColorStop(0, mixHex(irisColor, "#FDE68A", 0.32));
  irisGrad.addColorStop(0.62, irisColor);
  irisGrad.addColorStop(0.88, shadeHex(irisColor, 0.55));
  irisGrad.addColorStop(1, "#1C1917");
  ctx.fillStyle = irisGrad;
  ctx.beginPath();
  ctx.arc(ix, iy, irisR, 0, Math.PI * 2);
  ctx.fill();

  // Crisp pupil
  const pupilScale = emotion === "surprised" ? 0.46 : 0.54;
  const pupilR = irisR * pupilScale;
  ctx.fillStyle = "#09090B";
  ctx.beginPath();
  ctx.arc(ix, iy, pupilR, 0, Math.PI * 2);
  ctx.fill();

  // Primary Pixar glossy catchlight (top-left)
  ctx.fillStyle = "rgba(255, 255, 255, 0.94)";
  ctx.beginPath();
  ctx.ellipse(
    ix - irisR * 0.36,
    iy - irisR * 0.36,
    irisR * 0.22,
    irisR * 0.16,
    -0.5,
    0,
    Math.PI * 2
  );
  ctx.fill();

  // Secondary micro catchlight (bottom-right)
  ctx.fillStyle = "rgba(255, 255, 255, 0.65)";
  ctx.beginPath();
  ctx.arc(ix + irisR * 0.34, iy + irisR * 0.32, irisR * 0.09, 0, Math.PI * 2);
  ctx.fill();

  // 5. Dynamic Eyelids (Blink + Emotion expression)
  const emotionTopDrop =
    emotion === "chill" ? 0.28 : emotion === "grumpy" ? 0.22 : emotion === "happy" ? 0.08 : 0;
  const emotionBotRaise =
    emotion === "happy" ? 0.2 : emotion === "grumpy" ? 0.14 : emotion === "excited" ? 0.08 : 0;

  const topCover = clamp(Math.max(blinkAmount, emotionTopDrop + blinkAmount * 0.75), 0, 1.02);
  const botCover = clamp(Math.max(blinkAmount * 0.38, emotionBotRaise), 0, 0.72);

  if (topCover > 0.02) {
    const lidY = cy - r + topCover * r * 1.45;
    const tilt = emotion === "grumpy" ? (isLeftEye ? 0.16 : -0.16) * r : 0;
    ctx.fillStyle = mixHex(rimColor, "#FFFFFF", 0.22);
    ctx.beginPath();
    ctx.moveTo(cx - r * 1.15, cy - r * 1.15);
    ctx.lineTo(cx + r * 1.15, cy - r * 1.15);
    ctx.lineTo(cx + r * 1.15, lidY - tilt);
    ctx.quadraticCurveTo(cx, lidY + r * 0.08, cx - r * 1.15, lidY + tilt);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = shadeHex(rimColor, 0.55);
    ctx.lineWidth = Math.max(1.5, r * 0.06);
    ctx.beginPath();
    ctx.moveTo(cx - r * 1.05, lidY + tilt);
    ctx.quadraticCurveTo(cx, lidY + r * 0.08, cx + r * 1.05, lidY - tilt);
    ctx.stroke();
  }

  if (botCover > 0.02) {
    const lidY = cy + r - botCover * r * 1.05;
    ctx.fillStyle = mixHex(rimColor, "#FFFFFF", 0.18);
    ctx.beginPath();
    ctx.moveTo(cx - r * 1.15, cy + r * 1.15);
    ctx.lineTo(cx + r * 1.15, cy + r * 1.15);
    ctx.lineTo(cx + r * 1.15, lidY);
    ctx.quadraticCurveTo(cx, lidY - r * 0.06, cx - r * 1.15, lidY);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = shadeHex(rimColor, 0.65);
    ctx.lineWidth = Math.max(1.2, r * 0.045);
    ctx.beginPath();
    ctx.moveTo(cx - r * 1.05, lidY);
    ctx.quadraticCurveTo(cx, lidY - r * 0.06, cx + r * 1.05, lidY);
    ctx.stroke();
  }

  ctx.restore();
}

function drawPixarEyebrow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  eyeRadius: number,
  eyebrowColor: string,
  emotion: TalkingObjectEmotion,
  bounce: number,
  isLeftEye: boolean
) {
  const dir = isLeftEye ? 1 : -1;
  let lift = -eyeRadius * (1.2 + bounce * 0.12);
  let angle = -0.14 * dir;
  let arch = -eyeRadius * 0.24;

  if (emotion === "surprised") {
    lift -= eyeRadius * 0.2;
    arch = -eyeRadius * 0.34;
    angle = -0.22 * dir;
  } else if (emotion === "grumpy") {
    lift += eyeRadius * 0.14;
    angle = 0.26 * dir;
    arch = -eyeRadius * 0.08;
  } else if (emotion === "excited") {
    lift -= eyeRadius * 0.12;
    arch = -eyeRadius * 0.28;
    angle = -0.18 * dir;
  } else if (emotion === "dramatic") {
    angle = isLeftEye ? -0.24 : 0.08;
  }

  const bw = eyeRadius * 1.18;
  const bh = Math.max(4, eyeRadius * 0.26);
  const bx = cx;
  const by = cy + lift;

  ctx.save();
  ctx.translate(bx, by);
  ctx.rotate(angle);

  // Soft brow contact shadow onto mug
  ctx.fillStyle = "rgba(10, 8, 6, 0.26)";
  ctx.beginPath();
  ctx.moveTo(-bw * 0.52, bh * 0.35);
  ctx.quadraticCurveTo(0, arch + bh * 0.35, bw * 0.52, bh * 0.4);
  ctx.quadraticCurveTo(0, arch + bh * 1.25, -bw * 0.52, bh * 0.95);
  ctx.closePath();
  ctx.fill();

  // Sculpted 3D brow body
  const grad = ctx.createLinearGradient(0, arch - bh, 0, bh);
  grad.addColorStop(0, mixHex(eyebrowColor, "#FFFFFF", 0.24));
  grad.addColorStop(0.45, eyebrowColor);
  grad.addColorStop(1, shadeHex(eyebrowColor, 0.62));
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(-bw * 0.5, 0);
  ctx.quadraticCurveTo(0, arch - bh * 0.45, bw * 0.5, -bh * 0.1);
  ctx.quadraticCurveTo(bw * 0.56, bh * 0.35, bw * 0.46, bh * 0.52);
  ctx.quadraticCurveTo(0, arch + bh * 0.55, -bw * 0.48, bh * 0.48);
  ctx.quadraticCurveTo(-bw * 0.58, bh * 0.25, -bw * 0.5, 0);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function drawPixarTalkingMouth(
  ctx: CanvasRenderingContext2D,
  mx: number,
  my: number,
  mouthBaseW: number,
  rimColor: string,
  state: FaceRigRenderState
) {
  const open = clamp(state.mouthOpen, 0, 1);
  const widthFactor = clamp(state.mouthWidth, 0.65, 1.32);

  // Expressive base shape width & height driven by speech audio
  const mw = mouthBaseW * (0.86 + open * 0.2) * widthFactor;
  const mh = mouthBaseW * (0.14 + Math.pow(open, 0.85) * 0.58);

  const smileLift =
    state.emotion === "happy"
      ? -mh * 0.22
      : state.emotion === "grumpy"
      ? mh * 0.22
      : state.emotion === "surprised"
      ? 0
      : -mh * 0.08;

  const lipThickness = Math.max(4.5, mouthBaseW * 0.075);

  // Mouth path builder (curved expressive Pixar smile/frown/open-O contour)
  const buildCavityPath = (padX = 0, padY = 0) => {
    const hw = mw * 0.5 + padX;
    const hh = mh * 0.5 + padY;
    ctx.beginPath();
    if (open < 0.1) {
      // Closed expressive mouth contour
      ctx.moveTo(mx - hw, my - smileLift * 0.5);
      ctx.quadraticCurveTo(mx, my + hh * 0.7 - smileLift, mx + hw, my - smileLift * 0.5);
      ctx.quadraticCurveTo(mx, my + hh * 1.45 - smileLift, mx - hw, my - smileLift * 0.5);
    } else {
      // Rounded rubbery talking mouth shape (bean / D-curve)
      ctx.moveTo(mx - hw, my - hh * 0.15);
      ctx.bezierCurveTo(
        mx - hw * 0.65,
        my - hh * 0.92 + smileLift * 0.5,
        mx + hw * 0.65,
        my - hh * 0.92 + smileLift * 0.5,
        mx + hw,
        my - hh * 0.15
      );
      ctx.bezierCurveTo(
        mx + hw * 1.02,
        my + hh * 0.98,
        mx + hw * 0.55,
        my + hh * 1.15 - smileLift * 0.4,
        mx,
        my + hh * 1.12 - smileLift * 0.4
      );
      ctx.bezierCurveTo(
        mx - hw * 0.55,
        my + hh * 1.15 - smileLift * 0.4,
        mx - hw * 1.02,
        my + hh * 0.98,
        mx - hw,
        my - hh * 0.15
      );
    }
    ctx.closePath();
  };

  // 1. Soft drop shadow beneath lower lip on object
  ctx.save();
  const mouthDrop = ctx.createRadialGradient(
    mx,
    my + mh * 0.25,
    mw * 0.2,
    mx,
    my + mh * 0.3,
    mw * 0.78
  );
  mouthDrop.addColorStop(0, "rgba(12, 8, 6, 0.38)");
  mouthDrop.addColorStop(0.7, "rgba(12, 8, 6, 0.14)");
  mouthDrop.addColorStop(1, "rgba(12, 8, 6, 0)");
  ctx.fillStyle = mouthDrop;
  ctx.beginPath();
  ctx.ellipse(mx, my + mh * 0.22, mw * 0.75, Math.max(16, mh * 0.95), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 2. Molded 3D Lip Rim Collar matching the real object's material
  ctx.save();
  buildCavityPath(lipThickness, lipThickness * 0.85);
  const rimGrad = ctx.createLinearGradient(0, my - mh * 0.7, 0, my + mh * 0.9);
  rimGrad.addColorStop(0, shadeHex(rimColor, 0.74));
  rimGrad.addColorStop(0.32, rimColor);
  rimGrad.addColorStop(0.85, mixHex(rimColor, "#FFFFFF", 0.34));
  rimGrad.addColorStop(1, shadeHex(rimColor, 0.8));
  ctx.fillStyle = rimGrad;
  ctx.fill();
  ctx.restore();

  // 3. Recessed Oral Cavity + Tongue + Sculpted Teeth
  ctx.save();
  buildCavityPath(0, 0);
  ctx.clip();

  const cavityGrad = ctx.createRadialGradient(
    mx,
    my + mh * 0.08,
    mw * 0.08,
    mx,
    my + mh * 0.1,
    Math.max(mw, mh) * 0.75
  );
  cavityGrad.addColorStop(0, "#2A0A12");
  cavityGrad.addColorStop(0.65, "#160409");
  cavityGrad.addColorStop(1, "#070204");
  ctx.fillStyle = cavityGrad;
  ctx.fillRect(mx - mw, my - mh * 1.4, mw * 2, mh * 2.8);

  if (open >= 0.08) {
    // Glossy pink Pixar tongue anchored near bottom of cavity
    const tongueW = mw * 0.56;
    const tongueH = Math.max(4, mh * 0.56);
    const tongueY = my + mh * 0.74;
    const tongueGrad = ctx.createLinearGradient(0, tongueY - tongueH, 0, tongueY + tongueH * 0.4);
    tongueGrad.addColorStop(0, "#FDA4AF");
    tongueGrad.addColorStop(0.45, "#F43F5E");
    tongueGrad.addColorStop(1, "#9F1239");
    ctx.fillStyle = tongueGrad;
    ctx.beginPath();
    ctx.ellipse(mx, tongueY, tongueW * 0.5, tongueH, 0, Math.PI, Math.PI * 2);
    ctx.ellipse(mx, tongueY, tongueW * 0.5, tongueH * 0.38, 0, 0, Math.PI);
    ctx.fill();

    // Subtle central tongue crease
    ctx.strokeStyle = "rgba(136, 19, 55, 0.35)";
    ctx.lineWidth = Math.max(1, mw * 0.015);
    ctx.beginPath();
    ctx.moveTo(mx, tongueY - tongueH * 0.62);
    ctx.lineTo(mx, tongueY - tongueH * 0.12);
    ctx.stroke();

    // Rounded upper teeth row
    const upperToothH = clamp(mh * 0.34, 3, mouthBaseW * 0.15);
    drawRoundedTeethRow(
      ctx,
      mx,
      my - mh * 0.48 + smileLift * 0.2,
      mw * 0.74,
      upperToothH,
      true,
      6
    );

    // Rounded lower teeth row (visible when mouth opens wider)
    if (open > 0.28) {
      const lowerToothH = clamp((open - 0.2) * mh * 0.26, 2, mouthBaseW * 0.11);
      drawRoundedTeethRow(
        ctx,
        mx,
        my + mh * 0.88 - smileLift * 0.2,
        mw * 0.62,
        lowerToothH,
        false,
        5
      );
    }
  }

  // Inner lip shadow ring for crisp depth
  buildCavityPath(0, 0);
  ctx.strokeStyle = "rgba(10, 4, 6, 0.72)";
  ctx.lineWidth = Math.max(2, mouthBaseW * 0.032);
  ctx.stroke();
  ctx.restore();
}

export function drawPixarTalkingFaceRig(
  ctx: CanvasRenderingContext2D,
  canvasWidth: number,
  canvasHeight: number,
  rig: TalkingObjectAnalysis,
  state: FaceRigRenderState
) {
  const totalEyeSpan = clamp(rig.eyeScale, 0.1, 0.48) * canvasWidth;
  // Two big 3D eyes touching gently near the center bridge like Pixar mascots
  const singleEyeRadius = totalEyeSpan * 0.255;
  const eyeOffset = singleEyeRadius * 0.96;

  const eyeCenterX = clamp(rig.eyeCenterX, 0.12, 0.88) * canvasWidth;
  const eyeCenterY = clamp(rig.eyeCenterY, 0.12, 0.82) * canvasHeight;

  const leftEyeX = eyeCenterX - eyeOffset;
  const rightEyeX = eyeCenterX + eyeOffset;

  const mouthX = clamp(rig.mouthCenterX, 0.12, 0.88) * canvasWidth;
  const mouthY = clamp(rig.mouthCenterY, 0.2, 0.92) * canvasHeight;
  const mouthBaseW = clamp(rig.mouthScale, 0.08, 0.42) * canvasWidth;

  // Draw Left & Right Eyes
  drawSinglePixarEye(
    ctx,
    leftEyeX,
    eyeCenterY,
    singleEyeRadius,
    rig.irisColor,
    rig.mouthRimColor,
    state.blinkAmount,
    state.lookX,
    state.lookY,
    state.emotion,
    true
  );

  drawSinglePixarEye(
    ctx,
    rightEyeX,
    eyeCenterY,
    singleEyeRadius,
    rig.irisColor,
    rig.mouthRimColor,
    state.blinkAmount,
    state.lookX,
    state.lookY,
    state.emotion,
    false
  );

  // Draw Mobile Sculpted Eyebrows
  drawPixarEyebrow(
    ctx,
    leftEyeX,
    eyeCenterY,
    singleEyeRadius,
    rig.eyebrowColor,
    state.emotion,
    state.bounce,
    true
  );
  drawPixarEyebrow(
    ctx,
    rightEyeX,
    eyeCenterY,
    singleEyeRadius,
    rig.eyebrowColor,
    state.emotion,
    state.bounce,
    false
  );

  // Draw Lip-Synced Rubbery Mouth
  drawPixarTalkingMouth(
    ctx,
    mouthX,
    mouthY,
    mouthBaseW,
    rig.mouthRimColor,
    state
  );
}

function analyzeAudioLipSyncFrames(
  audioBuffer: AudioBuffer,
  fps: number,
  introPadSec: number,
  totalDurationSec: number
): Array<{ mouthOpen: number; mouthWidth: number; bounce: number }> {
  const sampleRate = audioBuffer.sampleRate;
  const channel = audioBuffer.getChannelData(0);
  const totalFrames = Math.ceil(totalDurationSec * fps);
  const windowSamples = Math.max(256, Math.floor(sampleRate / fps));

  // First find peak RMS to normalize expressively across voices
  let globalMaxRms = 0.01;
  const rawSamples: Array<{ rms: number; zcr: number }> = [];

  for (let frameIdx = 0; frameIdx < totalFrames; frameIdx++) {
    const frameTimeSec = frameIdx / fps;
    const audioTimeSec = frameTimeSec - introPadSec;
    if (audioTimeSec < 0 || audioTimeSec >= audioBuffer.duration) {
      rawSamples.push({ rms: 0, zcr: 0.1 });
      continue;
    }

    const startIdx = Math.floor(audioTimeSec * sampleRate);
    const endIdx = Math.min(channel.length, startIdx + windowSamples);
    if (endIdx <= startIdx) {
      rawSamples.push({ rms: 0, zcr: 0.1 });
      continue;
    }

    let sumSq = 0;
    let crossings = 0;
    let prev = channel[startIdx];
    for (let i = startIdx; i < endIdx; i++) {
      const s = channel[i];
      sumSq += s * s;
      if ((s >= 0 && prev < 0) || (s < 0 && prev >= 0)) {
        crossings++;
      }
      prev = s;
    }
    const count = endIdx - startIdx;
    const rms = Math.sqrt(sumSq / count);
    const zcr = crossings / count;
    if (rms > globalMaxRms) globalMaxRms = rms;
    rawSamples.push({ rms, zcr });
  }

  // Smooth temporally for rubbery natural jaw inertia
  const frames: Array<{ mouthOpen: number; mouthWidth: number; bounce: number }> = [];
  let smoothedOpen = 0;
  let smoothedWidth = 1.0;
  let smoothedBounce = 0;

  for (let i = 0; i < rawSamples.length; i++) {
    const { rms, zcr } = rawSamples[i];
    const norm = rms / globalMaxRms;
    const targetOpen = norm < 0.06 ? 0 : clamp(Math.pow(norm, 0.72) * 1.08, 0, 1);
    const targetWidth = norm < 0.06 ? 1.0 : clamp(0.82 + zcr * 2.2, 0.74, 1.28);
    const targetBounce = clamp(targetOpen * 0.9, 0, 1);

    smoothedOpen = smoothedOpen * 0.42 + targetOpen * 0.58;
    smoothedWidth = smoothedWidth * 0.52 + targetWidth * 0.48;
    smoothedBounce = smoothedBounce * 0.65 + targetBounce * 0.35;

    frames.push({
      mouthOpen: smoothedOpen,
      mouthWidth: smoothedWidth,
      bounce: smoothedBounce
    });
  }

  return frames;
}

function computeBlinkAtTime(t: number): number {
  const cycle = t % 3.4;
  if (cycle > 1.8 && cycle < 1.98) {
    const p = (cycle - 1.8) / 0.18;
    return Math.sin(p * Math.PI);
  }
  return 0;
}

export async function generateTalkingObjectVideo(
  params: TalkingObjectRenderParams
): Promise<GeneratedTalkingObjectResult> {
  const {
    imageDataUrl,
    analysis,
    spokenText,
    voiceCharacterId,
    customAudioFile,
    showSubtitles = true,
    brandConfig,
    onProgress
  } = params;

  onProgress?.(10, "កំពុងរៀបចំរូបភាព 3D & ម៉ាស៊ីនសំឡេង...");

  const img = await loadImageElement(imageDataUrl);
  const srcW = img.naturalWidth || 1080;
  const srcH = img.naturalHeight || 1080;
  const maxRenderSide = 1080;
  const scale = Math.min(1, maxRenderSide / Math.max(srcW, srcH));
  // Ensure even dimensions for WebM/VP9 encoder stability
  const width = Math.max(480, Math.round((srcW * scale) / 2) * 2);
  const height = Math.max(480, Math.round((srcH * scale) / 2) * 2);

  const AudioCtxClass =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const audioCtx = new AudioCtxClass();
  if (audioCtx.state === "suspended") {
    await audioCtx.resume();
  }

  let speechBuffer: AudioBuffer;
  if (customAudioFile) {
    onProgress?.(25, "កំពុងវិភាគរលកសំឡេងផ្ទាល់ខ្លួន...");
    const buf = await customAudioFile.arrayBuffer();
    speechBuffer = await audioCtx.decodeAudioData(buf);
  } else {
    onProgress?.(25, "កំពុងសំយោគសំឡេងនិយាយជាមួយតួអង្គ...");
    const cleanSpeech =
      spokenText.trim() ||
      analysis.suggestedDialogueKhmer ||
      "សួស្តី! ថ្ងៃនេះខ្ញុំអាចនិយាយបានដូចមនុស្សពិតប្រាកដហើយ!";

    const tts = await synthesizeSceneAudio(
      {
        id: `talking-obj-${Date.now()}`,
        characterId: voiceCharacterId || analysis.suggestedVoiceCharacterId || "kolap",
        emotion: analysis.emotion,
        text: cleanSpeech
      },
      STUDIO_PRESETS.cinematic
    );
    const ab = await tts.audioBlob.arrayBuffer();
    speechBuffer = await audioCtx.decodeAudioData(ab);
  }

  const introPadSec = 0.35;
  const outroPadSec = 0.45;
  const totalDuration = Math.max(2.5, introPadSec + speechBuffer.duration + outroPadSec);
  const fps = 30;
  const lipSyncFrames = analyzeAudioLipSyncFrames(
    speechBuffer,
    fps,
    introPadSec,
    totalDuration
  );

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas context unavailable");

  const dest = audioCtx.createMediaStreamDestination();
  const startEpoch = audioCtx.currentTime + 0.08;

  const speechSource = audioCtx.createBufferSource();
  speechSource.buffer = speechBuffer;
  const voiceGain = audioCtx.createGain();
  voiceGain.gain.setValueAtTime(1.0, startEpoch);
  speechSource.connect(voiceGain);
  voiceGain.connect(dest);
  speechSource.start(startEpoch + introPadSec);

  const mimeType = MediaRecorder.isTypeSupported("video/webm;codecs=vp9,opus")
    ? "video/webm;codecs=vp9,opus"
    : MediaRecorder.isTypeSupported("video/webm;codecs=vp8,opus")
    ? "video/webm;codecs=vp8,opus"
    : "video/webm";

  const canvasStream = canvas.captureStream(fps);
  const combinedStream = new MediaStream([
    ...canvasStream.getVideoTracks(),
    ...dest.stream.getAudioTracks()
  ]);

  const chunks: BlobPart[] = [];
  const recorder = new MediaRecorder(combinedStream, {
    mimeType,
    videoBitsPerSecond: 10_000_000,
    audioBitsPerSecond: 192_000
  });
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  recorder.start(200);
  onProgress?.(42, "កំពុងដំឡើងមុខ 3D & Lip-Sync តាមសំឡេងពិត (30 FPS)...");

  const totalFrames = Math.ceil(totalDuration * fps);
  const renderStartWall = performance.now();

  for (let frameIdx = 0; frameIdx < totalFrames; frameIdx++) {
    const t = frameIdx / fps;
    const frameSync = lipSyncFrames[Math.min(frameIdx, lipSyncFrames.length - 1)] || {
      mouthOpen: 0,
      mouthWidth: 1,
      bounce: 0
    };

    const blinkAmount = computeBlinkAtTime(t);
    const lookX = Math.sin(t * 1.15) * 0.36;
    const lookY = Math.cos(t * 1.45) * 0.2 - (frameSync.mouthOpen > 0.4 ? 0.1 : 0);

    // 1. Crisp real-world background & object photo stays solidly grounded (no object hopping/warping)
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    // 2. Smooth 3D Pixar eyes, brows, and lip-synced mouth anchored onto the object
    drawPixarTalkingFaceRig(ctx, width, height, analysis, {
      timeSec: t,
      mouthOpen: frameSync.mouthOpen,
      mouthWidth: frameSync.mouthWidth,
      blinkAmount,
      lookX,
      lookY,
      bounce: frameSync.bounce * 0.45,
      emotion: analysis.emotion
    });

    // 3. Optional crisp Khmer spoken subtitle near bottom
    if (showSubtitles && spokenText.trim()) {
      const displaySub = spokenText.trim();
      ctx.save();
      const fontSize = clamp(Math.round(width * 0.032), 18, 28);
      ctx.font = `700 ${fontSize}px "Cormorant Garamond", "Moulpali", serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const subY = height * 0.91;
      const metrics = ctx.measureText(displaySub);
      const boxW = Math.min(width * 0.9, metrics.width + 36);
      const boxH = fontSize + 18;
      ctx.fillStyle = "rgba(2, 6, 23, 0.72)";
      ctx.beginPath();
      ctx.roundRect((width - boxW) * 0.5, subY - boxH * 0.5, boxW, boxH, 10);
      ctx.fill();
      ctx.fillStyle = "#F8FAFC";
      ctx.fillText(displaySub, width * 0.5, subY, width * 0.86);
      ctx.restore();
    }

    // 4. Watermark if enabled
    if (brandConfig.showWatermark !== false) {
      ctx.save();
      ctx.font = `700 ${Math.max(12, Math.round(width * 0.016))}px "Cinzel Decorative", "Moul", serif`;
      ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
      ctx.textAlign = "right";
      ctx.fillText(brandConfig.brandName || "J.K STUDIOAI", width - 20, 28);
      ctx.restore();
    }

    // Pace frames smoothly with WebAudio clock
    const targetWallMs = renderStartWall + ((frameIdx + 1) / fps) * 1000;
    const waitMs = targetWallMs - performance.now();
    if (waitMs > 2) {
      await new Promise((r) => setTimeout(r, waitMs));
    } else if (frameIdx % 4 === 0) {
      await new Promise((r) => setTimeout(r, 0));
    }

    if (frameIdx % 8 === 0) {
      const pct = Math.min(96, 42 + Math.round((frameIdx / totalFrames) * 54));
      onProgress?.(pct, `កំពុង Render វីដេអូវត្ថុចេះនិយាយ 3D (${pct}%)...`);
    }
  }

  const stopPromise = new Promise<Blob>((resolve) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: "video/webm" }));
  });

  recorder.stop();
  const videoBlob = await stopPromise;
  const videoUrl = URL.createObjectURL(videoBlob);

  try {
    await audioCtx.close();
  } catch {
    // ignore
  }

  onProgress?.(100, "វត្ថុចេះនិយាយ 3D បានបង្កើតរួចរាល់!");

  return {
    videoUrl,
    videoBlob,
    mimeType: "video/webm",
    analysis,
    spokenText: spokenText.trim() || analysis.suggestedDialogueKhmer,
    totalDuration
  };
}
