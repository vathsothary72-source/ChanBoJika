import {
  BrandConfig,
  CinemaFormat,
  PromptAudioMode,
  PromptCameraStyle,
  PromptVideoPlan,
  PromptVideoShot,
  ThumbnailColorComboId,
  Typography3DStyleId,
  VideoVfxFlags,
  VisualWorldPreset
} from "../types";
import {
  createDefaultCharacterBible,
  getCharacterPortraitUrl,
  getEraBackdropUrl
} from "../data/studioAssets";
import { STUDIO_PRESETS, synthesizeSceneAudio } from "./audio";
import { getStoredAiEngine } from "./aiRegistry";
import { attachSilentAudioKeepAlive } from "./cinemaSoundEngine";

export interface GeneratedPromptVideoResult {
  videoUrl: string;
  videoBlob: Blob;
  mimeType: "video/mp4" | "video/webm";
  plan: PromptVideoPlan;
  totalDuration: number;
}

export interface VisualWorldPresetOption {
  id: VisualWorldPreset;
  label: string;
  badge: string;
  samplePrompt: string;
}

export const VISUAL_WORLD_PRESETS: VisualWorldPresetOption[] = [
  {
    id: "auto",
    label: "ស្វ័យប្រវត្តិ (AI Auto)",
    badge: "Auto",
    samplePrompt: ""
  },
  {
    id: "cyberpunk_triangle_tunnel",
    label: "Cyberpunk Triangle Tunnel 4K",
    badge: "Tunnel",
    samplePrompt:
      "4k Trippy Triangle Cyberpunk Neon Tunnel Abstract Metallic Red Color Relax Background Loop, seamless zoom, Octane specular reflections"
  },
  {
    id: "trippy_checker_vortex",
    label: "Trippy Checkerboard Vortex",
    badge: "Vortex",
    samplePrompt:
      "Hypnotic 3D twisting black and white checkerboard neon ribbons vortex, glowing cyan yellow magenta edges, infinite seamless loop"
  },
  {
    id: "digital_delirium_cyborg",
    label: "Digital Delirium Damaged Cyborg",
    badge: "Cyborg",
    samplePrompt:
      "Digital delirium damaged cyborg sci-fi animation loop, Cinema4D Octane Render, glitch chrome android, neon optical core"
  },
  {
    id: "anyma_sphere_stage",
    label: "Anyma Sphere Dome Concert",
    badge: "Sphere",
    samplePrompt:
      "Anyma THE END OF GENESYS at Sphere Las Vegas giant LED dome concert show, monumental sci-fi cyborg hologram and laser beams"
  }
];

export interface ThumbnailColorComboOption {
  id: ThumbnailColorComboId;
  label: string;
  khmerTag: string;
  c1: string;
  c2: string;
  strobe: string;
}

export const THUMBNAIL_COLOR_COMBOS: ThumbnailColorComboOption[] = [
  { id: "auto", label: "Auto Palette", khmerTag: "ស្វ័យប្រវត្តិ", c1: "#A855F7", c2: "#22D3EE", strobe: "#FFFFFF" },
  { id: "red_yellow", label: "Red + Yellow", khmerTag: "ថាមពលខ្លាំង", c1: "#EF4444", c2: "#FACC15", strobe: "#FEF08A" },
  { id: "blue_orange", label: "Blue + Orange", khmerTag: "កម្រិត Contrast", c1: "#0284C7", c2: "#F97316", strobe: "#FDBA74" },
  { id: "purple_gold", label: "Purple + Gold", khmerTag: "ប្រណិត VIP", c1: "#7E22CE", c2: "#F59E0B", strobe: "#FDE68A" },
  { id: "green_white", label: "Green + White", khmerTag: "ស្អាតធម្មជាតិ", c1: "#16A34A", c2: "#F8FAFC", strobe: "#BBF7D0" },
  { id: "black_red", label: "Black + Red", khmerTag: "រឹងមាំ Cyberpunk", c1: "#DC2626", c2: "#18181B", strobe: "#FCA5A5" },
  { id: "cyan_black", label: "Cyan + Black", khmerTag: "បច្ចេកវិទ្យា", c1: "#06B6D4", c2: "#0F172A", strobe: "#A5F3FC" },
  { id: "pink_purple", label: "Pink + Purple", khmerTag: "ច្នៃប្រឌិតរស់រវើក", c1: "#EC4899", c2: "#7C3AED", strobe: "#FBCFE8" },
  { id: "orange_black", label: "Orange + Black", khmerTag: "ទាក់ទាញភ្នែក", c1: "#EA580C", c2: "#111827", strobe: "#FED7AA" },
  { id: "white_red", label: "White + Red", khmerTag: "ដាច់ខាតភ្លឺច្បាស់", c1: "#FFFFFF", c2: "#DC2626", strobe: "#FECACA" },
  { id: "gold_black", label: "Gold + Black", khmerTag: "ប្រណិត High-End", c1: "#FBBF24", c2: "#09090B", strobe: "#FEF3C7" },
  { id: "blue_white", label: "Blue + White", khmerTag: "អាជីពស្ងប់ស្ងាត់", c1: "#2563EB", c2: "#F8FAFC", strobe: "#BFDBFE" },
  { id: "yellow_black", label: "Yellow + Black", khmerTag: "លេចធ្លោខ្លាំង", c1: "#FACC15", c2: "#09090B", strobe: "#FEF9C3" }
];

export interface Typography3DStyleOption {
  id: Typography3DStyleId;
  label: string;
  tag: string;
  previewTop: string;
  previewBottom: string;
}

export const TYPOGRAPHY_3D_STYLES: Typography3DStyleOption[] = [
  { id: "none", label: "គ្មានអក្សរ 3D", tag: "Off", previewTop: "#94A3B8", previewBottom: "#475569" },
  { id: "glass_3d", label: "01 Glass 3D", tag: "កញ្ចក់ថ្លា", previewTop: "#E0F2FE", previewBottom: "#0284C7" },
  { id: "metal_3d", label: "02 Metal 3D", tag: "ដែក Chrome", previewTop: "#F8FAFC", previewBottom: "#475569" },
  { id: "neon_3d", label: "03 Neon 3D", tag: "ភ្លើង Neon", previewTop: "#F472B6", previewBottom: "#22D3EE" },
  { id: "ice_3d", label: "04 Ice 3D", tag: "ទឹកកករលោង", previewTop: "#ECFEFF", previewBottom: "#0EA5E9" },
  { id: "wood_3d", label: "05 Wood 3D", tag: "ឈើធម្មជាតិ", previewTop: "#D97706", previewBottom: "#78350F" },
  { id: "gold_3d", label: "06 Gold 3D", tag: "មាសប្រណិត", previewTop: "#FEF08A", previewBottom: "#B45309" },
  { id: "cartoon_3d", label: "07 Cartoon 3D", tag: "គំនូរជីវចល", previewTop: "#F43F5E", previewBottom: "#8B5CF6" },
  { id: "sand_3d", label: "08 Sand 3D", tag: "ខ្សាច់ 3D", previewTop: "#FDE68A", previewBottom: "#D97706" },
  { id: "fire_3d", label: "09 Fire 3D", tag: "ភ្លើងឆេះ", previewTop: "#FEF08A", previewBottom: "#DC2626" },
  { id: "bubble_3d", label: "10 Bubble 3D", tag: "ពពុះឥន្ទធនូ", previewTop: "#F9A8D4", previewBottom: "#38BDF8" },
  { id: "stone_3d", label: "11 Stone 3D", tag: "ថ្មរឹងមាំ", previewTop: "#CBD5E1", previewBottom: "#334155" },
  { id: "liquid_3d", label: "12 Liquid 3D", tag: "រាវ Metallic", previewTop: "#C084FC", previewBottom: "#06B6D4" }
];

export const DEFAULT_VIDEO_VFX_FLAGS: VideoVfxFlags = {
  glitchRgb: false,
  scanlines: true,
  anamorphicBloom: true,
  kineticZoomBeat: true,
  vhsGrain: false
};

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = (e) => reject(e);
    img.src = src;
  });
}

function createFeatheredPerformerCanvas(img: HTMLImageElement): HTMLCanvasElement {
  const w = img.naturalWidth || 768;
  const h = img.naturalHeight || 1024;
  const off = document.createElement("canvas");
  off.width = w;
  off.height = h;
  const octx = off.getContext("2d");
  if (!octx) return off;

  octx.drawImage(img, 0, 0, w, h);
  octx.globalCompositeOperation = "destination-in";

  // Softly blend left, right, and top borders while keeping the bottom edge solid & grounded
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

function getLightingColors(
  hue: PromptVideoShot["lightingHue"],
  palette: PromptVideoPlan["palette"]
): { c1: string; c2: string; strobe: string } {
  switch (hue) {
    case "crimson_orange":
      return { c1: "#F97316", c2: "#EC4899", strobe: "#FACC15" };
    case "emerald_laser":
      return { c1: "#10B981", c2: "#22D3EE", strobe: "#A7F3D0" };
    case "golden_strobe":
      return { c1: "#FACC15", c2: "#F97316", strobe: "#FFFFFF" };
    case "violet_cyan":
    default:
      return {
        c1: palette?.primaryHex || "#A855F7",
        c2: palette?.secondaryHex || "#22D3EE",
        strobe: palette?.strobeHex || "#FFFFFF"
      };
  }
}

function drawAtmosphericParticles(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  t: number,
  colors: { c1: string; c2: string; strobe: string },
  confetti: boolean
) {
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  const count = confetti ? 56 : 34;
  for (let i = 0; i < count; i++) {
    const px = ((i * 197 + t * (34 + (i % 4) * 18)) % (width + 40)) - 20;
    const py = ((i * 89 + t * (52 + (i % 5) * 20)) % (height + 40)) - 20;
    const r = confetti ? 2.2 + (i % 4) * 1.3 : 1.6 + (i % 3) * 1.1;
    ctx.fillStyle =
      i % 3 === 0 ? `${colors.strobe}AA` : i % 2 === 0 ? `${colors.c1}99` : `${colors.c2}99`;
    if (confetti && i % 2 === 0) {
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(t * 3.5 + i);
      ctx.fillRect(-r, -r * 0.5, r * 2.2, r);
      ctx.restore();
    } else {
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function getCameraTransform(
  cameraStyle: PromptCameraStyle,
  shotElapsed: number,
  shotDur: number
): { scale: number; tx: number; ty: number } {
  const p = Math.min(1, shotElapsed / Math.max(0.1, shotDur));
  const eased = p * p * (3 - 2 * p);
  switch (cameraStyle) {
    case "beat_pump_zoom":
    case "close_up_glamour":
      return {
        scale: 1.05 + eased * 0.06,
        tx: 0,
        ty: -8 * eased
      };
    case "tracking_run_pan":
      return {
        scale: 1.04 + eased * 0.03,
        tx: (0.5 - eased) * 22,
        ty: 0
      };
    case "handheld_club_shake":
    case "stage_wide_sweeps":
    default:
      return {
        scale: 1.01 + eased * 0.05,
        tx: (eased - 0.5) * 16,
        ty: 0
      };
  }
}

function drawNightclubWorld(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  t: number,
  beatPulse: number,
  bass: number,
  freqData: Uint8Array,
  colors: { c1: string; c2: string; strobe: string },
  fx: PromptVideoPlan["environmentFX"],
  action: PromptVideoShot["action"]
) {
  const horizonY = height * 0.68;

  // 1. Deep Club Ceiling Gradient
  const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
  skyGrad.addColorStop(0, "#03010A");
  skyGrad.addColorStop(0.55, "#110628");
  skyGrad.addColorStop(1, "#1D0B3B");
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, width, horizonY);

  // 2. Pulsing Stage Backlight Halo
  const stageGlow = ctx.createRadialGradient(
    width * 0.5,
    horizonY * 0.72,
    width * 0.04,
    width * 0.5,
    horizonY * 0.72,
    width * 0.55
  );
  stageGlow.addColorStop(0, `${colors.c2}55`);
  stageGlow.addColorStop(0.45, `${colors.c1}35`);
  stageGlow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = stageGlow;
  ctx.fillRect(0, 0, width, horizonY);

  // 3. Live 24-Band Audio-Reactive LED Spectrum Wall
  const barCount = 24;
  const wallW = width * 0.72;
  const wallLeft = (width - wallW) * 0.5;
  const barSlot = wallW / barCount;
  ctx.save();
  for (let i = 0; i < barCount; i++) {
    const binIdx = Math.min(freqData.length - 1, Math.floor((i / barCount) * 28));
    const amp = Math.max(0.12, (freqData[binIdx] || 0) / 255 + beatPulse * 0.25);
    const barH = amp * height * 0.28;
    const bx = wallLeft + i * barSlot + barSlot * 0.14;
    const bw = barSlot * 0.72;
    const barGrad = ctx.createLinearGradient(0, horizonY - barH, 0, horizonY);
    barGrad.addColorStop(0, colors.strobe);
    barGrad.addColorStop(0.45, colors.c2);
    barGrad.addColorStop(1, colors.c1);
    ctx.fillStyle = barGrad;
    ctx.globalAlpha = 0.42 + amp * 0.35;
    ctx.fillRect(bx, horizonY - barH, bw, barH);
  }
  ctx.restore();

  // 4. Elevated DJ Booth & Spinning Decks
  if (fx.djBooth || action === "dj_hype") {
    const boothW = width * 0.28;
    const boothH = height * 0.11;
    const bx = (width - boothW) * 0.5;
    const by = horizonY - boothH;
    ctx.save();
    ctx.fillStyle = "#090418";
    ctx.strokeStyle = colors.c2;
    ctx.lineWidth = 2.5;
    ctx.fillRect(bx, by, boothW, boothH);
    ctx.strokeRect(bx, by, boothW, boothH);

    // Glowing LED front strip
    ctx.fillStyle = beatPulse > 0.5 ? colors.strobe : colors.c1;
    ctx.fillRect(bx + 12, by + 10, boothW - 24, 5);

    // Spinning glowing vinyl discs on top
    for (const side of [-0.26, 0.26]) {
      const dx = width * 0.5 + boothW * side;
      ctx.beginPath();
      ctx.ellipse(dx, by - 2, boothW * 0.13, 5, 0, 0, Math.PI * 2);
      ctx.strokeStyle = colors.c2;
      ctx.stroke();
    }
    ctx.restore();
  }

  // 5. Volumetric Sweeping Club Laser Beams
  if (fx.lasers) {
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    const laserOrigins = [width * 0.16, width * 0.38, width * 0.62, width * 0.84];
    for (let i = 0; i < laserOrigins.length; i++) {
      const ox = laserOrigins[i];
      const oy = 0;
      const angleBase = Math.sin(t * (1.8 + i * 0.35) + i * 1.4) * 0.58;
      const tx = ox + Math.sin(angleBase) * height * 0.95;
      const ty = horizonY + height * 0.2;
      const spread = 24 + bass * 38;

      const beamGrad = ctx.createLinearGradient(ox, oy, tx, ty);
      const col = i % 2 === 0 ? colors.c2 : colors.c1;
      beamGrad.addColorStop(0, `${col}CC`);
      beamGrad.addColorStop(0.55, `${col}55`);
      beamGrad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(ox - 4, oy);
      ctx.lineTo(ox + 4, oy);
      ctx.lineTo(tx + spread, ty);
      ctx.lineTo(tx - spread, ty);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // 6. 3D Perspective Neon Dancefloor
  const floorGrad = ctx.createLinearGradient(0, horizonY, 0, height);
  floorGrad.addColorStop(0, "#15072E");
  floorGrad.addColorStop(0.4, "#0A041A");
  floorGrad.addColorStop(1, "#030109");
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, horizonY, width, height - horizonY);

  ctx.save();
  ctx.strokeStyle = colors.c2;
  ctx.globalAlpha = 0.24 + bass * 0.28;
  ctx.lineWidth = 1.4;
  // Perspective grid lines
  const vanishX = width * 0.5;
  for (let i = -8; i <= 8; i++) {
    ctx.beginPath();
    ctx.moveTo(vanishX + i * 24, horizonY);
    ctx.lineTo(vanishX + i * 155, height);
    ctx.stroke();
  }
  const scrollOffset = (t * 2.4) % 1;
  for (let r = 0; r < 8; r++) {
    const p = (r + scrollOffset) / 8;
    const ry = horizonY + Math.pow(p, 1.7) * (height - horizonY);
    ctx.beginPath();
    ctx.moveTo(0, ry);
    ctx.lineTo(width, ry);
    ctx.stroke();
  }
  ctx.restore();

  // 7. Cheering Crowd Silhouettes Jumping on Beat
  if (fx.crowdSilhouettes) {
    ctx.save();
    ctx.fillStyle = "#05020C";
    const crowdCount = 26;
    for (let i = 0; i < crowdCount; i++) {
      const cx = (i / (crowdCount - 1)) * width;
      const jump = Math.abs(Math.sin(t * 6.5 + i * 0.9)) * (6 + bass * 18);
      const headY = height * 0.91 - jump - (i % 3) * 6;
      ctx.beginPath();
      ctx.arc(cx, headY, 13, 0, Math.PI * 2);
      ctx.ellipse(cx, headY + 34, 22, 32, 0, 0, Math.PI * 2);
      ctx.fill();
      // Raised glowsticks/hands
      if (i % 2 === 0) {
        ctx.strokeStyle = i % 4 === 0 ? colors.c2 : colors.c1;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(cx + 10, headY + 12);
        ctx.lineTo(cx + 16, headY - 16 - jump * 0.4);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // 8. Kick Strobe Pulse
  if (fx.strobes && beatPulse > 0.72) {
    ctx.save();
    ctx.fillStyle = colors.strobe;
    ctx.globalAlpha = (beatPulse - 0.72) * 0.28;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }
}

function drawModernUrbanRoadWorld(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  t: number,
  beatPulse: number,
  colors: { c1: string; c2: string; strobe: string },
  speedLines: boolean
) {
  const horizonY = height * 0.64;

  // Neon Night Sky
  const sky = ctx.createLinearGradient(0, 0, 0, horizonY);
  sky.addColorStop(0, "#020617");
  sky.addColorStop(0.55, "#0F172A");
  sky.addColorStop(1, "#1E1B4B");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, horizonY);

  // Parallax Scrolling City Skyline
  ctx.save();
  const scrollX = (t * 95) % 140;
  for (let i = -1; i < Math.ceil(width / 70) + 2; i++) {
    const bx = i * 70 - scrollX;
    const bh = 95 + ((i * 53) % 150);
    const by = horizonY - bh;
    ctx.fillStyle = i % 2 === 0 ? "#081024" : "#0B1530";
    ctx.fillRect(bx, by, 64, bh);
    // Neon roof trim
    ctx.fillStyle = i % 3 === 0 ? colors.c2 : colors.c1;
    ctx.fillRect(bx + 2, by, 60, 3);
    // Lit skyscraper windows
    ctx.fillStyle = "rgba(250, 204, 21, 0.35)";
    for (let wy = by + 14; wy < horizonY - 14; wy += 18) {
      for (let wx = bx + 10; wx < bx + 54; wx += 14) {
        if ((wx + wy + i) % 3 !== 0) {
          ctx.fillRect(wx, wy, 7, 9);
        }
      }
    }
  }
  ctx.restore();

  // Wet Reflective Street
  const roadGrad = ctx.createLinearGradient(0, horizonY, 0, height);
  roadGrad.addColorStop(0, "#0F172A");
  roadGrad.addColorStop(1, "#02040A");
  ctx.fillStyle = roadGrad;
  ctx.fillRect(0, horizonY, width, height - horizonY);

  // Fast Moving Street Stripes & Neon Curb Glow
  ctx.save();
  ctx.fillStyle = colors.c2;
  ctx.fillRect(0, horizonY, width, 3);
  const dashScroll = (t * 420) % 120;
  ctx.fillStyle = "#FACC15";
  for (let dx = -120; dx < width + 120; dx += 120) {
    ctx.fillRect(dx - dashScroll, horizonY + (height - horizonY) * 0.45, 62, 6);
  }
  ctx.restore();

  // High-Speed Motion Lines
  if (speedLines) {
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    for (let i = 0; i < 22; i++) {
      const ly = ((i * 37) % height);
      const lx = width - ((t * (700 + (i % 5) * 140) + i * 97) % (width + 260));
      const len = 110 + (i % 4) * 55;
      ctx.strokeStyle = i % 2 === 0 ? `${colors.c2}88` : `${colors.strobe}66`;
      ctx.lineWidth = 1.5 + (i % 2) + beatPulse;
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.lineTo(lx + len, ly);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawPhotorealisticPerformer(
  ctx: CanvasRenderingContext2D,
  actorCanvas: HTMLCanvasElement,
  cx: number,
  groundBottomY: number,
  targetHeight: number,
  colors: { c1: string; c2: string; strobe: string },
  isSecondary: boolean = false
) {
  const aspect = actorCanvas.width / Math.max(1, actorCanvas.height);
  const drawH = targetHeight;
  const drawW = drawH * aspect;
  const drawX = cx - drawW * 0.5;
  const drawY = groundBottomY - drawH;

  ctx.save();
  if (isSecondary) {
    ctx.globalAlpha = 0.8;
    ctx.filter = "blur(1px) brightness(0.86)";
  }

  // Subtle rim-light halo anchored behind grounded performer
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  const rimGrad = ctx.createRadialGradient(
    cx,
    drawY + drawH * 0.35,
    drawW * 0.08,
    cx,
    drawY + drawH * 0.42,
    drawW * 0.72
  );
  rimGrad.addColorStop(0, `${colors.c2}${isSecondary ? "22" : "3A"}`);
  rimGrad.addColorStop(0.55, `${colors.c1}1C`);
  rimGrad.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = rimGrad;
  ctx.fillRect(drawX - drawW * 0.25, drawY, drawW * 1.5, drawH);
  ctx.restore();

  // Draw photorealistic human performer anchored flush at frame bottom (zero bounce/rocking)
  ctx.drawImage(actorCanvas, drawX, drawY, drawW, drawH);
  ctx.restore();
}

function drawArchitecturalShowcaseWorld(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  t: number,
  colors: { c1: string; c2: string; strobe: string }
) {
  const bg = ctx.createLinearGradient(0, 0, 0, height);
  bg.addColorStop(0, "#050914");
  bg.addColorStop(0.58, "#0B152B");
  bg.addColorStop(1, "#03060E");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle architectural CAD / laser grid floor
  const horizonY = height * 0.66;
  ctx.save();
  ctx.strokeStyle = `${colors.c2}33`;
  ctx.lineWidth = 1;
  for (let i = -8; i <= 8; i++) {
    ctx.beginPath();
    ctx.moveTo(width * 0.5 + i * 28, horizonY);
    ctx.lineTo(width * 0.5 + i * 150, height);
    ctx.stroke();
  }
  const offset = (t * 0.65) % 1;
  for (let r = 0; r < 6; r++) {
    const p = (r + offset) / 6;
    const ry = horizonY + p * p * (height - horizonY);
    ctx.beginPath();
    ctx.moveTo(0, ry);
    ctx.lineTo(width, ry);
    ctx.stroke();
  }
  ctx.restore();

  // Diagonal metallic powder-coat specular sheen sweep
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  const sweepX = ((t * 210) % (width + 420)) - 210;
  const sheen = ctx.createLinearGradient(sweepX - 140, 0, sweepX + 140, height);
  sheen.addColorStop(0, "rgba(0,0,0,0)");
  sheen.addColorStop(0.5, `${colors.c2}2A`);
  sheen.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, width, height);

  // Precision laser-cut accent line
  ctx.strokeStyle = `${colors.strobe}66`;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(width * 0.08, horizonY);
  ctx.lineTo(width * 0.92, horizonY);
  ctx.stroke();
  ctx.restore();
}

function detectSciFiVisualWorld(
  preset: VisualWorldPreset | undefined,
  combinedPromptText: string
): Exclude<VisualWorldPreset, "auto"> | null {
  if (preset && preset !== "auto") return preset;
  const lower = combinedPromptText.toLowerCase();
  if (/anyma|genesys|sphere|las vegas|monolith/i.test(lower)) {
    return "anyma_sphere_stage";
  }
  if (/checker|checkerboard|vortex|ribbon|trippy.*stripe|optical illusion/i.test(lower)) {
    return "trippy_checker_vortex";
  }
  if (/delirium|cyborg|android|damaged.*robot|c4d|octanerender|daz3d|glitchart/i.test(lower)) {
    return "digital_delirium_cyborg";
  }
  if (/triangle.*tunnel|cyberpunk.*tunnel|metallic red|neon tunnel|trippy triangle/i.test(lower)) {
    return "cyberpunk_triangle_tunnel";
  }
  return null;
}

function resolveComboColors(
  baseColors: { c1: string; c2: string; strobe: string },
  comboId?: ThumbnailColorComboId,
  sciFiWorld?: Exclude<VisualWorldPreset, "auto"> | null
): { c1: string; c2: string; strobe: string } {
  if (comboId && comboId !== "auto") {
    const found = THUMBNAIL_COLOR_COMBOS.find((c) => c.id === comboId);
    if (found) {
      return { c1: found.c1, c2: found.c2, strobe: found.strobe };
    }
  }
  if (sciFiWorld === "cyberpunk_triangle_tunnel") {
    return { c1: "#EF4444", c2: "#FF1E56", strobe: "#FCA5A5" };
  }
  if (sciFiWorld === "trippy_checker_vortex") {
    return { c1: "#06B6D4", c2: "#FACC15", strobe: "#EC4899" };
  }
  if (sciFiWorld === "digital_delirium_cyborg") {
    return { c1: "#EF4444", c2: "#22D3EE", strobe: "#F8FAFC" };
  }
  if (sciFiWorld === "anyma_sphere_stage") {
    return { c1: "#38BDF8", c2: "#F43F5E", strobe: "#FDE047" };
  }
  return baseColors;
}

function drawCyberpunkTriangleTunnelWorld(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  t: number,
  beatPulse: number,
  colors: { c1: string; c2: string; strobe: string }
) {
  const cx = width * 0.5;
  const cy = height * 0.5;
  const maxDim = Math.max(width, height);

  // Deep obsidian & metallic crimson atmospheric base
  const bg = ctx.createRadialGradient(cx, cy, 18, cx, cy, maxDim * 0.72);
  bg.addColorStop(0, `${colors.c1}33`);
  bg.addColorStop(0.35, "#1A050B");
  bg.addColorStop(0.75, "#07030A");
  bg.addColorStop(1, "#020105");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle dark metallic diagonal ribs in background
  ctx.save();
  ctx.strokeStyle = `${colors.c1}26`;
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + t * 0.12;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 28, cy + Math.sin(a) * 28);
    ctx.lineTo(cx + Math.cos(a) * maxDim, cy + Math.sin(a) * maxDim);
    ctx.stroke();
  }
  ctx.restore();

  // 22 Concentric 3D Rotating Perspective Triangles zooming continuously
  const layers = 22;
  const speed = 1.15;
  ctx.save();
  for (let i = layers - 1; i >= 0; i--) {
    const zNorm = ((i / layers) + ((t * speed) % (1 / layers)) * layers * 0.08 + t * 0.36) % 1;
    const depth = Math.pow(zNorm, 2.15); // Exponential perspective expansion
    const radius = 14 + depth * maxDim * 0.74 * (1 + beatPulse * 0.06);
    const rot = (1 - zNorm) * 1.45 + Math.sin(t * 0.7 + i * 0.18) * 0.35 + t * 0.25;
    const alpha = Math.min(1, zNorm * 1.6) * (1 - Math.max(0, (zNorm - 0.88) / 0.12));

    const pts: Array<[number, number]> = [];
    for (let v = 0; v < 3; v++) {
      const ang = rot + (v * Math.PI * 2) / 3 - Math.PI / 2;
      pts.push([cx + Math.cos(ang) * radius, cy + Math.sin(ang) * radius]);
    }

    // Metallic dark prism face
    ctx.globalAlpha = Math.max(0.08, alpha * 0.78);
    const faceGrad = ctx.createLinearGradient(pts[0][0], pts[0][1], pts[1][0], pts[1][1]);
    faceGrad.addColorStop(0, `${colors.c1}14`);
    faceGrad.addColorStop(0.5, "rgba(10, 12, 22, 0.55)");
    faceGrad.addColorStop(1, `${colors.c2}18`);
    ctx.fillStyle = faceGrad;
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    ctx.lineTo(pts[1][0], pts[1][1]);
    ctx.lineTo(pts[2][0], pts[2][1]);
    ctx.closePath();
    ctx.fill();

    // Glowing Neon Metallic Edge
    ctx.globalAlpha = Math.max(0.15, alpha);
    ctx.strokeStyle = i % 3 === 0 ? colors.strobe : i % 2 === 0 ? colors.c2 : colors.c1;
    ctx.lineWidth = Math.max(1.2, (1.5 + depth * 7) * (1 + beatPulse * 0.35));
    ctx.shadowColor = i % 2 === 0 ? colors.c2 : colors.c1;
    ctx.shadowBlur = 10 + depth * 22;
    ctx.stroke();

    // Inner metallic highlight bevel line
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "rgba(255, 255, 255, 0.38)";
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }
  ctx.restore();

  // Pulsing Core Singularity Glow
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  const core = ctx.createRadialGradient(cx, cy, 2, cx, cy, 120 + beatPulse * 60);
  core.addColorStop(0, "#FFFFFF");
  core.addColorStop(0.25, colors.strobe);
  core.addColorStop(0.6, `${colors.c1}66`);
  core.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(cx, cy, 160 + beatPulse * 60, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawTrippyCheckerVortexWorld(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  t: number,
  beatPulse: number,
  colors: { c1: string; c2: string; strobe: string }
) {
  const cx = width * 0.5;
  const cy = height * 0.48;
  const maxR = Math.hypot(width, height) * 0.72;

  ctx.fillStyle = "#04020B";
  ctx.fillRect(0, 0, width, height);

  // Hypnotic radial twisted checkerboard tunnel floor/background
  const rings = 16;
  const sectors = 24;
  ctx.save();
  for (let r = rings - 1; r >= 0; r--) {
    const p1 = Math.pow(((r + (t * 1.9) % 1) / rings), 1.65);
    const p2 = Math.pow(((r + 1 + (t * 1.9) % 1) / rings), 1.65);
    const r1 = 18 + p1 * maxR;
    const r2 = 18 + p2 * maxR;
    const twist1 = Math.sin(t * 1.4 + r * 0.35) * 0.45 + t * 0.4;
    const twist2 = Math.sin(t * 1.4 + (r + 1) * 0.35) * 0.45 + t * 0.4;

    for (let s = 0; s < sectors; s++) {
      const a1 = (s / sectors) * Math.PI * 2;
      const a2 = ((s + 1) / sectors) * Math.PI * 2;
      const isWhite = (r + s) % 2 === 0;
      ctx.fillStyle = isWhite ? "#F8FAFC" : "#09090E";
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a1 + twist1) * r1, cy + Math.sin(a1 + twist1) * r1);
      ctx.lineTo(cx + Math.cos(a1 + twist2) * r2, cy + Math.sin(a1 + twist2) * r2);
      ctx.lineTo(cx + Math.cos(a2 + twist2) * r2, cy + Math.sin(a2 + twist2) * r2);
      ctx.lineTo(cx + Math.cos(a2 + twist1) * r1, cy + Math.sin(a2 + twist1) * r1);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();

  // Swirled 3D Checkered Ribbons with Glowing Rainbow Neon Borders
  const neonPalette = [colors.c1, colors.c2, colors.strobe, "#22D3EE", "#FACC15", "#EC4899"];
  const ribbonCount = 5;
  ctx.save();
  for (let rb = 0; rb < ribbonCount; rb++) {
    const phase = (rb / ribbonCount) * Math.PI * 2 + t * 0.85;
    const neonCol = neonPalette[rb % neonPalette.length];
    const segments = 28;
    const ribbonW = 28 + rb * 5 + beatPulse * 10;

    for (let seg = 0; seg < segments; seg++) {
      const u1 = seg / segments;
      const u2 = (seg + 1) / segments;
      const rad1 = 40 + u1 * maxR * 0.78;
      const rad2 = 40 + u2 * maxR * 0.78;
      const ang1 = phase + u1 * 3.4 + Math.sin(t * 2 + u1 * 4) * 0.4;
      const ang2 = phase + u2 * 3.4 + Math.sin(t * 2 + u2 * 4) * 0.4;

      const x1 = cx + Math.cos(ang1) * rad1;
      const y1 = cy + Math.sin(ang1) * rad1;
      const x2 = cx + Math.cos(ang2) * rad2;
      const y2 = cy + Math.sin(ang2) * rad2;

      const nx1 = -Math.sin(ang1) * ribbonW * (0.4 + u1 * 0.85);
      const ny1 = Math.cos(ang1) * ribbonW * (0.4 + u1 * 0.85);
      const nx2 = -Math.sin(ang2) * ribbonW * (0.4 + u2 * 0.85);
      const ny2 = Math.cos(ang2) * ribbonW * (0.4 + u2 * 0.85);

      // Checker tile half A & B
      ctx.fillStyle = (seg + rb) % 2 === 0 ? "#F8FAFC" : "#0B0D14";
      ctx.beginPath();
      ctx.moveTo(x1 - nx1, y1 - ny1);
      ctx.lineTo(x2 - nx2, y2 - ny2);
      ctx.lineTo(x2 + nx2, y2 + ny2);
      ctx.lineTo(x1 + nx1, y1 + ny1);
      ctx.closePath();
      ctx.fill();

      // Glowing Neon Ribbon Edge Rail
      ctx.strokeStyle = neonCol;
      ctx.lineWidth = 3.2;
      ctx.shadowColor = neonCol;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.moveTo(x1 - nx1, y1 - ny1);
      ctx.lineTo(x2 - nx2, y2 - ny2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x1 + nx1, y1 + ny1);
      ctx.lineTo(x2 + nx2, y2 + ny2);
      ctx.stroke();
    }
  }
  ctx.restore();

  // Vortex dark center eye
  const eyeGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, 90);
  eyeGrad.addColorStop(0, "#020107");
  eyeGrad.addColorStop(0.6, `${colors.c1}44`);
  eyeGrad.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = eyeGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, 90, 0, Math.PI * 2);
  ctx.fill();
}

function drawDigitalDeliriumCyborgWorld(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  t: number,
  beatPulse: number,
  colors: { c1: string; c2: string; strobe: string }
) {
  const cx = width * 0.5;
  const cy = height * 0.46;
  const unit = Math.min(width, height);

  // Dark Octane Studio Backdrop
  const bg = ctx.createLinearGradient(0, 0, 0, height);
  bg.addColorStop(0, "#03060F");
  bg.addColorStop(0.55, "#0B1120");
  bg.addColorStop(1, "#02040A");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Dual volumetric rim-light clouds
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  const leftGlow = ctx.createRadialGradient(cx - unit * 0.34, cy, 10, cx - unit * 0.25, cy, unit * 0.55);
  leftGlow.addColorStop(0, `${colors.c1}55`);
  leftGlow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = leftGlow;
  ctx.fillRect(0, 0, width, height);

  const rightGlow = ctx.createRadialGradient(cx + unit * 0.34, cy, 10, cx + unit * 0.25, cy, unit * 0.55);
  rightGlow.addColorStop(0, `${colors.c2}55`);
  rightGlow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = rightGlow;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();

  // Rotating Sci-Fi Wireframe Halos & Telemetry HUD Rings
  ctx.save();
  ctx.translate(cx, cy);
  for (let r = 0; r < 3; r++) {
    ctx.save();
    ctx.rotate(t * (0.4 + r * 0.25) * (r % 2 === 0 ? 1 : -1));
    ctx.strokeStyle = r === 1 ? `${colors.c1}AA` : `${colors.c2}88`;
    ctx.lineWidth = r === 0 ? 2 : 1.4;
    ctx.setLineDash(r === 1 ? [18, 12] : [6, 10]);
    ctx.beginPath();
    ctx.arc(0, 0, unit * (0.28 + r * 0.085) + beatPulse * 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();

  // Damaged Cyborg Bust & Metallic Chrome Armor
  const breathe = Math.sin(t * 2.1) * 5;
  const glitchShift = Math.sin(t * 29) > 0.92 ? (Math.random() - 0.5) * 14 : 0;
  ctx.save();
  ctx.translate(cx + glitchShift, cy + breathe);

  // Armored Shoulders & Mechanical Chest Chassis
  const metalGrad = ctx.createLinearGradient(-unit * 0.24, -unit * 0.2, unit * 0.24, unit * 0.38);
  metalGrad.addColorStop(0, "#E2E8F0");
  metalGrad.addColorStop(0.28, "#475569");
  metalGrad.addColorStop(0.65, "#0F172A");
  metalGrad.addColorStop(1, "#334155");

  ctx.fillStyle = metalGrad;
  ctx.strokeStyle = colors.c2;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-unit * 0.26, unit * 0.42);
  ctx.lineTo(-unit * 0.21, unit * 0.15);
  ctx.lineTo(-unit * 0.08, unit * 0.09);
  ctx.lineTo(unit * 0.08, unit * 0.09);
  ctx.lineTo(unit * 0.22, unit * 0.16);
  ctx.lineTo(unit * 0.26, unit * 0.42);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Exposed Glowing Neck Conduits / Damaged Cable Wiring
  ctx.lineWidth = 3;
  for (let c = -2; c <= 2; c++) {
    ctx.strokeStyle = c % 2 === 0 ? colors.c1 : colors.c2;
    ctx.beginPath();
    ctx.moveTo(c * unit * 0.025, unit * 0.02);
    ctx.quadraticCurveTo(c * unit * 0.045, unit * 0.12, c * unit * 0.03, unit * 0.24);
    ctx.stroke();
  }

  // Glowing Damaged Chest Reactor Core
  ctx.save();
  ctx.shadowColor = colors.c1;
  ctx.shadowBlur = 18 + beatPulse * 14;
  ctx.fillStyle = colors.c1;
  ctx.beginPath();
  ctx.arc(0, unit * 0.24, unit * 0.042 + beatPulse * 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath();
  ctx.arc(0, unit * 0.24, unit * 0.018, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Cyborg Head / Helmet Shell (Damaged Left Plate Exposing Cybernetic Eye)
  ctx.fillStyle = metalGrad;
  ctx.strokeStyle = "#94A3B8";
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.ellipse(0, -unit * 0.06, unit * 0.115, unit * 0.155, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Damaged Crack / Cutaway Cavity on Right Side of Faceplate
  ctx.fillStyle = "#05070D";
  ctx.strokeStyle = colors.c1;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(unit * 0.01, -unit * 0.14);
  ctx.lineTo(unit * 0.09, -unit * 0.1);
  ctx.lineTo(unit * 0.075, 0);
  ctx.lineTo(unit * 0.02, unit * 0.03);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Left Visor Slit & Exposed Glowing Red/Cyan Optical Sensor Eye
  ctx.save();
  ctx.shadowColor = colors.c1;
  ctx.shadowBlur = 22;
  ctx.fillStyle = colors.c1;
  ctx.beginPath();
  ctx.arc(unit * 0.048, -unit * 0.065, unit * 0.02 + beatPulse * 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath();
  ctx.arc(unit * 0.048, -unit * 0.065, unit * 0.008, 0, Math.PI * 2);
  ctx.fill();

  ctx.shadowColor = colors.c2;
  ctx.strokeStyle = colors.c2;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-unit * 0.075, -unit * 0.07);
  ctx.lineTo(-unit * 0.02, -unit * 0.06);
  ctx.stroke();
  ctx.restore();

  // Welding / Short-circuit Electric Sparks from damaged temple
  if (Math.sin(t * 17) > 0.25) {
    ctx.strokeStyle = colors.strobe;
    ctx.lineWidth = 1.8;
    for (let sp = 0; sp < 6; sp++) {
      const sa = (sp / 6) * Math.PI + t * 14;
      const sr = unit * (0.04 + ((sp * 19 + t * 90) % 10) * 0.012);
      ctx.beginPath();
      ctx.moveTo(unit * 0.08, -unit * 0.04);
      ctx.lineTo(unit * 0.08 + Math.cos(sa) * sr, -unit * 0.04 + Math.sin(sa) * sr);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawAnymaSphereStageWorld(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  t: number,
  beatPulse: number,
  colors: { c1: string; c2: string; strobe: string }
) {
  const cx = width * 0.5;
  const domeCenterY = height * 0.54;
  const domeR = Math.max(width, height) * 0.62;
  const stageY = height * 0.78;

  // Pitch Black Arena Sky
  ctx.fillStyle = "#020308";
  ctx.fillRect(0, 0, width, height);

  // Massive Sphere Las Vegas LED Dome Screen clipped to Upper Dome Arc
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, domeCenterY, domeR, Math.PI, Math.PI * 2);
  ctx.lineTo(width, stageY);
  ctx.lineTo(0, stageY);
  ctx.closePath();
  ctx.clip();

  const domeSky = ctx.createRadialGradient(cx, height * 0.42, 20, cx, height * 0.45, domeR);
  domeSky.addColorStop(0, `${colors.c1}55`);
  domeSky.addColorStop(0.45, "#0B1228");
  domeSky.addColorStop(1, "#02040D");
  ctx.fillStyle = domeSky;
  ctx.fillRect(0, 0, width, stageY);

  // Sphere Curved LED Matrix Latitude/Longitude Wireframe Mesh
  ctx.strokeStyle = `${colors.c2}35`;
  ctx.lineWidth = 1.2;
  for (let i = 1; i <= 7; i++) {
    ctx.beginPath();
    ctx.ellipse(cx, height * 0.62, width * (0.14 * i), height * (0.09 * i), 0, Math.PI, Math.PI * 2);
    ctx.stroke();
  }
  for (let i = -5; i <= 5; i++) {
    ctx.beginPath();
    ctx.moveTo(cx + i * width * 0.05, 0);
    ctx.quadraticCurveTo(cx + i * width * 0.14, height * 0.36, cx + i * width * 0.19, stageY);
    ctx.stroke();
  }

  // Colossal Luminous Digital Cyborg / Anyma Genesys Monolith Figure Inside Sphere
  const hover = Math.sin(t * 1.4) * 10;
  ctx.save();
  ctx.translate(cx, height * 0.46 + hover);
  ctx.shadowColor = colors.c1;
  ctx.shadowBlur = 28 + beatPulse * 18;

  // Luminous Halo Ring behind Giant Head
  ctx.strokeStyle = colors.strobe;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, -height * 0.12, height * 0.21 + beatPulse * 8, 0, Math.PI * 2);
  ctx.stroke();

  // Giant Cybernetic Figure Torso + Shoulders + Hands Reaching toward Glass
  const holoGrad = ctx.createLinearGradient(0, -height * 0.26, 0, height * 0.32);
  holoGrad.addColorStop(0, "#FFFFFF");
  holoGrad.addColorStop(0.35, colors.c1);
  holoGrad.addColorStop(0.8, colors.c2);
  holoGrad.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = holoGrad;

  // Head
  ctx.beginPath();
  ctx.ellipse(0, -height * 0.14, height * 0.075, height * 0.095, 0, 0, Math.PI * 2);
  ctx.fill();

  // Shoulders & Chest
  ctx.beginPath();
  ctx.moveTo(-height * 0.22, height * 0.28);
  ctx.quadraticCurveTo(-height * 0.18, -height * 0.03, 0, -height * 0.03);
  ctx.quadraticCurveTo(height * 0.18, -height * 0.03, height * 0.22, height * 0.28);
  ctx.closePath();
  ctx.fill();

  // Glowing Visor Strip across Giant Face
  ctx.fillStyle = colors.c2;
  ctx.fillRect(-height * 0.045, -height * 0.145, height * 0.09, 5);
  ctx.restore();
  ctx.restore();

  // Arena Concert Laser Beams & Stage Deck
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  const sources = [width * 0.2, width * 0.5, width * 0.8];
  for (let i = 0; i < sources.length; i++) {
    const sx = sources[i];
    const sweep = Math.sin(t * (1.2 + i * 0.4) + i) * 0.55;
    const tx = sx + Math.sin(sweep) * width * 0.65;
    const beam = ctx.createLinearGradient(sx, stageY, tx, 0);
    beam.addColorStop(0, `${i % 2 === 0 ? colors.c1 : colors.c2}DD`);
    beam.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(sx - 6, stageY);
    ctx.lineTo(sx + 6, stageY);
    ctx.lineTo(tx + 46, 0);
    ctx.lineTo(tx - 46, 0);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Arena Floor & Cheering Crowd Silhouettes holding Glowing Phones
  ctx.fillStyle = "#04050B";
  ctx.fillRect(0, stageY, width, height - stageY);
  ctx.fillStyle = colors.c1;
  ctx.fillRect(0, stageY, width, 3);

  ctx.save();
  const count = 34;
  for (let i = 0; i < count; i++) {
    const px = (i / (count - 1)) * width;
    const bob = Math.abs(Math.sin(t * 4.5 + i)) * (4 + beatPulse * 10);
    const py = height * 0.9 - bob - (i % 3) * 5;
    ctx.fillStyle = "#020307";
    ctx.beginPath();
    ctx.arc(px, py, 9, 0, Math.PI * 2);
    ctx.ellipse(px, py + 24, 15, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    if (i % 3 === 0) {
      ctx.fillStyle = i % 2 === 0 ? "#E0F2FE" : colors.strobe;
      ctx.fillRect(px + 6, py - 14 - bob * 0.5, 4, 7);
    }
  }
  ctx.restore();
}

export function draw3DTypographyTitle(
  ctx: CanvasRenderingContext2D,
  text: string,
  styleId: Typography3DStyleId,
  cx: number,
  cy: number,
  maxWidth: number,
  fontSize: number,
  t: number,
  colors: { c1: string; c2: string; strobe: string }
) {
  const cleanText = text.trim();
  if (!cleanText || styleId === "none") return;

  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `900 ${fontSize}px "Kantumruy Pro", "Plus Jakarta Sans", "Orbitron", sans-serif`;

  const measuredW = ctx.measureText(cleanText).width;
  const fitScale = measuredW > maxWidth ? maxWidth / measuredW : 1;
  ctx.translate(cx, cy);
  ctx.scale(fitScale, fitScale);

  // Depth extrusion layers
  const depthSteps = 10;
  const depthColors: Record<Exclude<Typography3DStyleId, "none">, { side: string; top: string; mid: string; bot: string; stroke: string; glow: string }> = {
    glass_3d: { side: "#0C4A6E", top: "#F0F9FF", mid: "#7DD3FC", bot: "#0284C7", stroke: "#E0F2FE", glow: "#38BDF8" },
    metal_3d: { side: "#1E293B", top: "#FFFFFF", mid: "#94A3B8", bot: "#334155", stroke: "#F8FAFC", glow: "#CBD5E1" },
    neon_3d: { side: "#4C1D95", top: "#F9A8D4", mid: "#EC4899", bot: "#22D3EE", stroke: "#FFFFFF", glow: "#EC4899" },
    ice_3d: { side: "#075985", top: "#FFFFFF", mid: "#A5F3FC", bot: "#0284C7", stroke: "#ECFEFF", glow: "#22D3EE" },
    wood_3d: { side: "#451A03", top: "#F59E0B", mid: "#B45309", bot: "#78350F", stroke: "#FDE68A", glow: "#D97706" },
    gold_3d: { side: "#78350F", top: "#FEF9C3", mid: "#FACC15", bot: "#B45309", stroke: "#FEF08A", glow: "#F59E0B" },
    cartoon_3d: { side: "#3B0764", top: "#FB7185", mid: "#FACC15", bot: "#38BDF8", stroke: "#0F172A", glow: "#F43F5E" },
    sand_3d: { side: "#78350F", top: "#FEF3C7", mid: "#FCD34D", bot: "#D97706", stroke: "#FDE68A", glow: "#F59E0B" },
    fire_3d: { side: "#7F1D1D", top: "#FEF08A", mid: "#F97316", bot: "#DC2626", stroke: "#FDE047", glow: "#EF4444" },
    bubble_3d: { side: "#4C1D95", top: "#F5D0FE", mid: "#A855F7", bot: "#22D3EE", stroke: "#FFFFFF", glow: "#E879F9" },
    stone_3d: { side: "#1E293B", top: "#E2E8F0", mid: "#64748B", bot: "#334155", stroke: "#94A3B8", glow: "#64748B" },
    liquid_3d: { side: "#164E63", top: "#E879F9", mid: colors.c1, bot: colors.c2, stroke: "#F0ABFC", glow: colors.c2 }
  };

  const mat = depthColors[styleId];

  // Shadow behind 3D extrusion
  ctx.fillStyle = "rgba(0, 0, 0, 0.55)";
  ctx.fillText(cleanText, 10, 12);

  // Stacked 3D Bevel Extrusion
  for (let d = depthSteps; d >= 1; d--) {
    ctx.fillStyle = mat.side;
    ctx.fillText(cleanText, d * 0.9, d * 1.15);
  }

  // Front Material Gradient
  const faceGrad = ctx.createLinearGradient(0, -fontSize * 0.55, 0, fontSize * 0.55);
  faceGrad.addColorStop(0, mat.top);
  faceGrad.addColorStop(0.48, mat.mid);
  faceGrad.addColorStop(1, mat.bot);

  ctx.save();
  ctx.shadowColor = mat.glow;
  ctx.shadowBlur = styleId === "neon_3d" || styleId === "fire_3d" ? 26 : 14;
  ctx.fillStyle = faceGrad;
  ctx.fillText(cleanText, 0, 0);
  ctx.restore();

  // Glossy Specular Edge Bevel
  ctx.lineWidth = styleId === "cartoon_3d" ? 4.5 : 2.2;
  ctx.strokeStyle = mat.stroke;
  ctx.strokeText(cleanText, 0, 0);

  // Animated glint sweep across 3D text
  const glintX = ((t * 160) % (maxWidth * 1.2)) - maxWidth * 0.6;
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  const glint = ctx.createLinearGradient(glintX - 40, -30, glintX + 40, 30);
  glint.addColorStop(0, "rgba(255,255,255,0)");
  glint.addColorStop(0.5, "rgba(255,255,255,0.45)");
  glint.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = glint;
  ctx.fillText(cleanText, 0, 0);
  ctx.restore();

  // Rising Sparks/Bubbles for Fire 3D & Bubble 3D
  if (styleId === "fire_3d" || styleId === "bubble_3d") {
    ctx.save();
    for (let i = 0; i < 8; i++) {
      const px = Math.sin(i * 2.1 + t * 2.2) * (Math.min(maxWidth, measuredW) * 0.42);
      const py = -((t * 45 + i * 17) % 60);
      ctx.fillStyle = styleId === "fire_3d" ? "#FACC15" : "rgba(255,255,255,0.75)";
      ctx.beginPath();
      ctx.arc(px, py, styleId === "fire_3d" ? 2.5 : 4.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  ctx.restore();
}

function applyPostVfxLayer(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  t: number,
  beatPulse: number,
  colors: { c1: string; c2: string; strobe: string },
  vfx: VideoVfxFlags
) {
  // 1. Anamorphic Horizontal Lens Streak & Neon Bloom
  if (vfx.anamorphicBloom) {
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    const flareY = height * 0.48;
    const flareGrad = ctx.createLinearGradient(0, flareY, width, flareY);
    flareGrad.addColorStop(0, "rgba(0,0,0,0)");
    flareGrad.addColorStop(0.5, `${colors.c2}${beatPulse > 0.5 ? "38" : "1E"}`);
    flareGrad.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = flareGrad;
    ctx.fillRect(0, flareY - 14 - beatPulse * 10, width, 28 + beatPulse * 20);
    ctx.restore();
  }

  // 2. Chromatic Glitch Slices on High-Energy Beats
  if (vfx.glitchRgb && (beatPulse > 0.62 || Math.sin(t * 23) > 0.9)) {
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    for (let g = 0; g < 4; g++) {
      const gy = ((Math.sin(t * 37 + g * 19) * 0.5 + 0.5) * height) | 0;
      const gh = 6 + ((g * 7) % 18);
      ctx.fillStyle = g % 2 === 0 ? `${colors.c1}44` : `${colors.c2}44`;
      ctx.fillRect(0, gy, width, gh);
    }
    ctx.restore();
  }

  // 3. Crisp Sci-Fi Scanlines
  if (vfx.scanlines) {
    ctx.save();
    ctx.fillStyle = "rgba(0, 0, 0, 0.16)";
    for (let y = 0; y < height; y += 4) {
      ctx.fillRect(0, y, width, 1);
    }
    ctx.restore();
  }

  // 4. VHS / Cinema Vignette + Subtle Film Grain
  if (vfx.vhsGrain) {
    ctx.save();
    ctx.fillStyle = "rgba(255, 255, 255, 0.04)";
    for (let i = 0; i < 65; i++) {
      const gx = ((Math.sin(t * 91 + i * 17) * 0.5 + 0.5) * width) | 0;
      const gy = ((Math.cos(t * 73 + i * 31) * 0.5 + 0.5) * height) | 0;
      ctx.fillRect(gx, gy, 2, 2);
    }
    ctx.restore();
  }

  const vig = ctx.createRadialGradient(
    width * 0.5,
    height * 0.5,
    Math.min(width, height) * 0.34,
    width * 0.5,
    height * 0.5,
    Math.max(width, height) * 0.72
  );
  vig.addColorStop(0, "rgba(0,0,0,0)");
  vig.addColorStop(1, "rgba(0,0,0,0.42)");
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, width, height);
}

export async function fetchPromptVideoPlan(params: {
  prompt: string;
  durationSec?: number;
  audioMode?: PromptAudioMode;
  customNarrationText?: string;
}): Promise<PromptVideoPlan> {
  const planRes = await fetch("/api/ai/prompt-to-video-plan", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      prompt: params.prompt,
      targetDurationSec: params.durationSec ?? 12,
      audioModeOverride: params.audioMode ?? "auto",
      narrationOverrideKhmer: params.customNarrationText || "",
      selectedModel: getStoredAiEngine()
    })
  });

  if (!planRes.ok) {
    const errData = await planRes.json().catch(() => ({}));
    throw new Error(errData?.message || "មិនអាចវិភាគ Prompt បានទេ");
  }

  return (await planRes.json()) as PromptVideoPlan;
}

export async function generatePromptVideo(params: {
  prompt: string;
  durationSec?: number;
  cinemaFormat?: CinemaFormat;
  audioMode?: PromptAudioMode;
  visualPreset?: VisualWorldPreset;
  colorComboId?: ThumbnailColorComboId;
  typography3DStyle?: Typography3DStyleId;
  title3DText?: string;
  vfxFlags?: VideoVfxFlags;
  customPerformerUrl?: string;
  customSceneImageUrls?: string[];
  customBackdropVideoFile?: File | null;
  customBackdropVideoUrl?: string;
  customAudioFile?: File | null;
  customNarrationText?: string;
  narrationVoiceId?: string;
  precomputedPlan?: PromptVideoPlan | null;
  brandConfig: BrandConfig;
  onProgress?: (pct: number, msg: string) => void;
}): Promise<GeneratedPromptVideoResult> {
  const {
    prompt,
    durationSec = 12,
    cinemaFormat = "widescreen_169",
    audioMode = "auto",
    visualPreset = "auto",
    colorComboId = "auto",
    typography3DStyle = "none",
    title3DText = "",
    vfxFlags = DEFAULT_VIDEO_VFX_FLAGS,
    customPerformerUrl,
    customSceneImageUrls = [],
    customBackdropVideoUrl,
    customAudioFile,
    customNarrationText,
    narrationVoiceId,
    precomputedPlan,
    brandConfig,
    onProgress
  } = params;

  onProgress?.(8, "AI Director កំពុងវិភាគ Prompt ១០០% របស់អ្នក...");

  const plan =
    precomputedPlan && Array.isArray(precomputedPlan.shots) && precomputedPlan.shots.length > 0
      ? precomputedPlan
      : await fetchPromptVideoPlan({
          prompt,
          durationSec,
          audioMode,
          customNarrationText
        });

  const totalDuration = Math.max(
    6,
    plan.shots.reduce((acc, s) => acc + Math.max(1.5, Number(s.durationSec) || 3), 0)
  );

  onProgress?.(22, `កំពុងរៀបចំឈុតឆាកដើមថ្មី ១០០% តាម Prompt (${plan.eraRealm})...`);

  const charBible = createDefaultCharacterBible();
  const castIds =
    Array.isArray(plan.castCharacterIds) && plan.castCharacterIds.length > 0
      ? plan.castCharacterIds
      : ["sreymom", "piseth"];

  let customPerformerCanvas: HTMLCanvasElement | null = null;
  const performerCanvases: HTMLCanvasElement[] = [];

  if (customPerformerUrl) {
    try {
      const customImg = await loadImage(customPerformerUrl);
      customPerformerCanvas = createFeatheredPerformerCanvas(customImg);
      performerCanvases.push(customPerformerCanvas);
    } catch {
      // ignore
    }
  }
  for (const cid of castIds) {
    try {
      const img = await loadImage(getCharacterPortraitUrl(cid, plan.eraRealm, charBible));
      performerCanvases.push(createFeatheredPerformerCanvas(img));
    } catch {
      // ignore
    }
  }

  const sceneImages: HTMLImageElement[] = [];
  for (const sceneUrl of customSceneImageUrls) {
    if (!sceneUrl) continue;
    try {
      const sImg = await loadImage(sceneUrl);
      sceneImages.push(sImg);
    } catch {
      // ignore broken image
    }
  }

  let eraBackdropImg: HTMLImageElement | null = null;
  try {
    eraBackdropImg = await loadImage(getEraBackdropUrl(plan.eraRealm));
  } catch {
    eraBackdropImg = null;
  }

  // Only load custom backdrop video if the user EXPLICITLY uploaded one in the UI
  let customVideoEl: HTMLVideoElement | null = null;
  if (customBackdropVideoUrl) {
    customVideoEl = document.createElement("video");
    customVideoEl.src = customBackdropVideoUrl;
    customVideoEl.muted = true;
    customVideoEl.loop = true;
    customVideoEl.playsInline = true;
    await new Promise<void>((resolve) => {
      if (!customVideoEl) return resolve();
      const done = () => resolve();
      customVideoEl.onloadeddata = done;
      customVideoEl.onerror = done;
      setTimeout(done, 2000);
    });
  }

  onProgress?.(36, "កំពុងសំយោគភ្លេងចង្វាក់ & សំឡេងពិត...");

  const AudioCtxClass =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const audioCtx = new AudioCtxClass();
  if (audioCtx.state === "suspended") {
    await audioCtx.resume();
  }

  const dest = audioCtx.createMediaStreamDestination();
  const analyser = audioCtx.createAnalyser();
  analyser.fftSize = 128;
  analyser.smoothingTimeConstant = 0.72;
  analyser.connect(dest);
  const freqData = new Uint8Array(analyser.frequencyBinCount);

  const effectiveNarration =
    (customNarrationText && customNarrationText.trim()) || plan.narrationTextKhmer?.trim() || "";
  const shouldSynthesizeVoice =
    Boolean(effectiveNarration) &&
    audioMode !== "music_only" &&
    (Boolean(customNarrationText?.trim()) || plan.audioMode === "music_plus_vocal");

  let narrationBuffer: AudioBuffer | null = null;
  if (shouldSynthesizeVoice) {
    try {
      const tts = await synthesizeSceneAudio(
        {
          id: `prompt-tts-${Date.now()}`,
          characterId: narrationVoiceId || castIds[0] || "sreymom",
          emotion: "រំភើប",
          text: effectiveNarration
        },
        STUDIO_PRESETS.cinematic
      );
      const ab = await tts.audioBlob.arrayBuffer();
      narrationBuffer = await audioCtx.decodeAudioData(ab);
    } catch {
      narrationBuffer = null;
    }
  }

  let customAudioBuffer: AudioBuffer | null = null;
  if (customAudioFile) {
    try {
      const ab = await customAudioFile.arrayBuffer();
      customAudioBuffer = await audioCtx.decodeAudioData(ab);
    } catch {
      customAudioBuffer = null;
    }
  }

  const startEpoch = audioCtx.currentTime + 0.08;
  let keepAliveController: { stop: () => void } | null = null;
  let customAudioGain: GainNode | null = null;

  if (customAudioBuffer) {
    const src = audioCtx.createBufferSource();
    src.buffer = customAudioBuffer;
    src.loop = true;
    customAudioGain = audioCtx.createGain();
    customAudioGain.gain.setValueAtTime(0.78, startEpoch);
    src.connect(customAudioGain);
    customAudioGain.connect(analyser);
    src.start(startEpoch);
    src.stop(startEpoch + totalDuration + 0.1);
  }

  if (narrationBuffer) {
    const speechSrc = audioCtx.createBufferSource();
    speechSrc.buffer = narrationBuffer;
    speechSrc.connect(analyser);
    speechSrc.start(startEpoch + 0.35);

    if (customAudioGain) {
      customAudioGain.gain.setTargetAtTime(0.24, startEpoch + 0.3, 0.12);
      customAudioGain.gain.setTargetAtTime(
        0.78,
        startEpoch + 0.35 + narrationBuffer.duration,
        0.25
      );
    }
  }

  if (!customAudioBuffer && !narrationBuffer) {
    keepAliveController = attachSilentAudioKeepAlive(audioCtx, analyser, startEpoch);
  }

  const width = cinemaFormat === "vertical_916" ? 720 : 1280;
  const height = cinemaFormat === "vertical_916" ? 1280 : 720;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas context unavailable");

  const mimeType = MediaRecorder.isTypeSupported("video/webm;codecs=vp9,opus")
    ? "video/webm;codecs=vp9,opus"
    : MediaRecorder.isTypeSupported("video/webm;codecs=vp8,opus")
    ? "video/webm;codecs=vp8,opus"
    : "video/webm";

  const canvasStream = canvas.captureStream(30);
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

  const shotTimeline: Array<{ shot: PromptVideoShot; startSec: number; endSec: number }> = [];
  let cursor = 0;
  for (const s of plan.shots) {
    const dur = Math.max(1.5, Number(s.durationSec) || 3);
    shotTimeline.push({ shot: s, startSec: cursor, endSec: cursor + dur });
    cursor += dur;
  }

  if (customVideoEl) {
    try {
      await customVideoEl.play();
    } catch {
      // ignore
    }
  }

  recorder.start(250);
  onProgress?.(46, "កំពុងសំយោគឈុតវីដេអូ ១០០% តាម Prompt (30 FPS)...");

  const fps = 30;
  const totalFrames = Math.ceil(totalDuration * fps);
  const renderStartWall = performance.now();

  for (let frameIdx = 0; frameIdx < totalFrames; frameIdx++) {
    const t = frameIdx / fps;
    const activeEntry =
      shotTimeline.find((item) => t >= item.startSec && t < item.endSec) ||
      shotTimeline[shotTimeline.length - 1];
    const shot = activeEntry.shot;
    const shotElapsed = Math.max(0, t - activeEntry.startSec);

    analyser.getByteFrequencyData(freqData);
    const bass = ((freqData[0] + freqData[1] + freqData[2] + freqData[3]) / (4 * 255)) || 0;

    const beatPos = t * (Math.max(70, plan.bpm) / 60);
    const beatPulse = Math.max(bass, Math.pow(1 - (beatPos % 1), 3));
    const sciFiWorld = detectSciFiVisualWorld(visualPreset, `${prompt} ${shot.visualPromptEn || ""}`);
    const colors = resolveComboColors(
      getLightingColors(shot.lightingHue, plan.palette),
      colorComboId,
      sciFiWorld
    );

    ctx.save();
    ctx.clearRect(0, 0, width, height);

    const cam = getCameraTransform(shot.cameraStyle, shotElapsed, shot.durationSec);
    const beatZoom = vfxFlags.kineticZoomBeat ? 1 + beatPulse * 0.028 : 1;
    ctx.translate(width * 0.5 + cam.tx, height * 0.5 + cam.ty);
    ctx.scale(cam.scale * beatZoom, cam.scale * beatZoom);
    ctx.translate(-width * 0.5, -height * 0.5);

    const isDynamicClubOrUrban =
      plan.eraRealm === "nightclub_edm" ||
      plan.eraRealm === "modern_urban" ||
      shot.action === "sprint_run" ||
      shot.action === "club_dance" ||
      shot.action === "dj_hype" ||
      shot.action === "crowd_jump";

    const shotIdx = Math.max(0, shotTimeline.findIndex((x) => x.shot.id === shot.id));
    const isArchitecturalOrProduct =
      /(gtpc|powder coat|laser|cnc|railing|staircase|gate|stainless|kbs steel|glass|architecture|factory|product|showcase|បង្កាន់ដៃ|ទ្វារ|ដែក|ឡាស៊ែរ|កញ្ចក់|អ៊ីណុក|ចំហុយ|ផលិតផល|រោងចក្រ)/i.test(
        `${prompt} ${shot.visualPromptEn || ""}`
      );

    // 1. Background Environment (Custom video OR Multi-photo storyboard OR Sci-Fi/Trippy/Anyma OR Architectural/Club/Era)
    const hasRealUploadedVideo = Boolean(customVideoEl && customVideoEl.readyState >= 2);
    const hasSceneImages = sceneImages.length > 0;
    if (hasRealUploadedVideo && customVideoEl) {
      const vw = customVideoEl.videoWidth || 1280;
      const vh = customVideoEl.videoHeight || 720;
      const sc = Math.max(width / vw, height / vh);
      ctx.drawImage(
        customVideoEl,
        (width - vw * sc) * 0.5,
        (height - vh * sc) * 0.5,
        vw * sc,
        vh * sc
      );
    } else if (hasSceneImages) {
      const activeSceneImg = sceneImages[shotIdx % sceneImages.length];
      const iw = activeSceneImg.naturalWidth || 1280;
      const ih = activeSceneImg.naturalHeight || 720;
      const sc = Math.max(width / iw, height / ih) * 1.06;
      ctx.drawImage(
        activeSceneImg,
        (width - iw * sc) * 0.5,
        (height - ih * sc) * 0.5,
        iw * sc,
        ih * sc
      );
      // Subtle specular sheen over real product photos
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      const sweepX = ((t * 200) % (width + 380)) - 190;
      const sheen = ctx.createLinearGradient(sweepX - 110, 0, sweepX + 110, height);
      sheen.addColorStop(0, "rgba(0,0,0,0)");
      sheen.addColorStop(0.5, `${colors.c2}22`);
      sheen.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = sheen;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    } else if (sciFiWorld === "cyberpunk_triangle_tunnel") {
      drawCyberpunkTriangleTunnelWorld(ctx, width, height, t, beatPulse, colors);
    } else if (sciFiWorld === "trippy_checker_vortex") {
      drawTrippyCheckerVortexWorld(ctx, width, height, t, beatPulse, colors);
    } else if (sciFiWorld === "digital_delirium_cyborg") {
      drawDigitalDeliriumCyborgWorld(ctx, width, height, t, beatPulse, colors);
    } else if (sciFiWorld === "anyma_sphere_stage") {
      drawAnymaSphereStageWorld(ctx, width, height, t, beatPulse, colors);
    } else if (isArchitecturalOrProduct) {
      drawArchitecturalShowcaseWorld(
        ctx,
        width,
        height,
        t,
        colors
      );
    } else if (plan.eraRealm === "nightclub_edm" || plan.environmentFX?.clubStage) {
      if (eraBackdropImg) {
        const iw = eraBackdropImg.naturalWidth || 1280;
        const ih = eraBackdropImg.naturalHeight || 720;
        const sc = Math.max(width / iw, height / ih) * 1.08;
        ctx.save();
        ctx.filter = `brightness(${0.84 + beatPulse * 0.14}) contrast(1.06)`;
        ctx.drawImage(
          eraBackdropImg,
          (width - iw * sc) * 0.5,
          (height - ih * sc) * 0.5,
          iw * sc,
          ih * sc
        );
        ctx.restore();
        ctx.save();
        ctx.globalAlpha = 0.34;
        ctx.globalCompositeOperation = "screen";
        drawNightclubWorld(
          ctx,
          width,
          height,
          t,
          beatPulse,
          bass,
          freqData,
          colors,
          plan.environmentFX,
          shot.action
        );
        ctx.restore();
      } else {
        drawNightclubWorld(
          ctx,
          width,
          height,
          t,
          beatPulse,
          bass,
          freqData,
          colors,
          plan.environmentFX,
          shot.action
        );
      }
    } else if (plan.eraRealm === "modern_urban" || shot.action === "sprint_run") {
      if (eraBackdropImg) {
        const iw = eraBackdropImg.naturalWidth || 1280;
        const ih = eraBackdropImg.naturalHeight || 720;
        const sc = Math.max(width / iw, height / ih) * 1.08;
        ctx.save();
        ctx.filter = "brightness(0.78) contrast(1.08)";
        ctx.drawImage(
          eraBackdropImg,
          (width - iw * sc) * 0.5,
          (height - ih * sc) * 0.5,
          iw * sc,
          ih * sc
        );
        ctx.restore();
        ctx.save();
        ctx.globalAlpha = 0.28;
        ctx.globalCompositeOperation = "screen";
        drawModernUrbanRoadWorld(
          ctx,
          width,
          height,
          t,
          beatPulse,
          colors,
          Boolean(plan.environmentFX?.speedLines || shot.action === "sprint_run")
        );
        ctx.restore();
      } else {
        drawModernUrbanRoadWorld(
          ctx,
          width,
          height,
          t,
          beatPulse,
          colors,
          Boolean(plan.environmentFX?.speedLines || shot.action === "sprint_run")
        );
      }
    } else if (eraBackdropImg) {
      const iw = eraBackdropImg.naturalWidth || 1280;
      const ih = eraBackdropImg.naturalHeight || 720;
      const sc = Math.max(width / iw, height / ih) * 1.06;
      ctx.drawImage(
        eraBackdropImg,
        (width - iw * sc) * 0.5,
        (height - ih * sc) * 0.5,
        iw * sc,
        ih * sc
      );
    }

    // 2. Grounded Storyboard Performer Layer
    // Never paste unrelated studio actor portraits over real user video, uploaded scene photos,
    // architectural/industrial showcases, or Sci-Fi/Trippy/Anyma abstract loops unless user explicitly uploaded a performer image.
    const activeLeadCanvas =
      (hasRealUploadedVideo || hasSceneImages || isArchitecturalOrProduct || Boolean(sciFiWorld)) &&
      !customPerformerCanvas
        ? null
        : customPerformerCanvas || performerCanvases[0] || null;

    if (activeLeadCanvas) {
      const shotIdx = Math.max(0, shotTimeline.findIndex((x) => x.shot.id === shot.id));
      const shotProgress = Math.min(1, shotElapsed / Math.max(0.5, shot.durationSec));
      const groundBottomY =
        cinemaFormat === "anamorphic_239" ? Math.round(height * 0.885) : height;
      const actionContext = `${prompt} ${shot.visualPromptEn || ""}`.toLowerCase();
      const isCombatScene =
        shot.action === "martial_action" ||
        /fight|combat|sword|battle|duel|warrior|វាយ|ដាវ|ប្រយុទ្ធ/.test(actionContext);
      const isTrackingPan =
        shot.action === "sprint_run" || /walk|stride|run|march|ដើរ|រត់/.test(actionContext);
      const subtlePan = isTrackingPan ? (shotProgress - 0.5) * width * 0.04 : 0;

      if (isCombatScene && performerCanvases.length > 1) {
        const leftWarrior = customPerformerCanvas || performerCanvases[0];
        const rightWarrior = performerCanvases[1 % performerCanvases.length];

        drawPhotorealisticPerformer(
          ctx,
          leftWarrior,
          width * 0.34,
          groundBottomY,
          height * 0.82,
          colors,
          false
        );
        drawPhotorealisticPerformer(
          ctx,
          rightWarrior,
          width * 0.66,
          groundBottomY,
          height * 0.82,
          colors,
          false
        );
      } else {
        if (
          isDynamicClubOrUrban &&
          shot.cameraStyle !== "close_up_glamour" &&
          shot.dancerCount > 1 &&
          performerCanvases.length > 1
        ) {
          const supportCount = Math.min(2, performerCanvases.length - 1);
          for (let sIdx = 0; sIdx < supportCount; sIdx++) {
            const supportActor = performerCanvases[(sIdx + 1) % performerCanvases.length];
            const sideSign = sIdx === 0 ? -1 : 1;
            const sx = width * 0.5 + sideSign * width * 0.25 + subtlePan * 0.5;
            drawPhotorealisticPerformer(
              ctx,
              supportActor,
              sx,
              groundBottomY,
              height * 0.72,
              colors,
              true
            );
          }
        }

        const leadActor =
          customPerformerCanvas ||
          performerCanvases[shotIdx % Math.max(1, performerCanvases.length)] ||
          activeLeadCanvas;

        const leadHeight =
          shot.cameraStyle === "close_up_glamour"
            ? height * 0.88
            : height * 0.82;

        drawPhotorealisticPerformer(
          ctx,
          leadActor,
          width * 0.5 + subtlePan,
          groundBottomY,
          leadHeight * (1 + shotProgress * 0.03),
          colors,
          false
        );
      }
    }

    drawAtmosphericParticles(
      ctx,
      width,
      height,
      t,
      colors,
      Boolean(plan.environmentFX?.confetti)
    );
    ctx.restore();

    applyPostVfxLayer(ctx, width, height, t, beatPulse, colors, vfxFlags);

    if (title3DText.trim() && typography3DStyle !== "none") {
      const titleY = cinemaFormat === "vertical_916" ? height * 0.22 : height * 0.2;
      const titleFontSize = cinemaFormat === "vertical_916" ? 76 : 86;
      draw3DTypographyTitle(
        ctx,
        title3DText,
        typography3DStyle,
        width * 0.5,
        titleY,
        width * 0.84,
        titleFontSize,
        t,
        colors
      );
    }

    if (shot.captionKhmer && shot.captionKhmer.trim()) {
      ctx.save();
      ctx.font = '700 28px "Cormorant Garamond", "Moulpali", serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const cy = cinemaFormat === "anamorphic_239" ? height * 0.81 : height * 0.88;
      ctx.fillStyle = "rgba(2, 6, 23, 0.72)";
      const textW = Math.min(width * 0.84, ctx.measureText(shot.captionKhmer).width + 44);
      ctx.fillRect((width - textW) * 0.5, cy - 22, textW, 44);
      ctx.fillStyle = "#F8FAFC";
      ctx.fillText(shot.captionKhmer, width * 0.5, cy);
      ctx.restore();
    }

    if (cinemaFormat === "anamorphic_239") {
      const barH = Math.round(height * 0.115);
      ctx.fillStyle = "#000000";
      ctx.fillRect(0, 0, width, barH);
      ctx.fillRect(0, height - barH, width, barH);
    }

    if (brandConfig.showWatermark !== false) {
      ctx.save();
      ctx.font = '700 16px "Cinzel Decorative", "Moul", serif';
      ctx.fillStyle = "rgba(248, 250, 252, 0.58)";
      ctx.textAlign = "right";
      const markY = cinemaFormat === "anamorphic_239" ? Math.round(height * 0.115) + 28 : 34;
      ctx.fillText(brandConfig.brandName || "J.K STUDIOAI", width - 24, markY);
      ctx.restore();
    }

    const targetWallMs = renderStartWall + ((frameIdx + 1) / fps) * 1000;
    const waitMs = targetWallMs - performance.now();
    if (waitMs > 2) {
      await new Promise((r) => setTimeout(r, waitMs));
    } else if (frameIdx % 4 === 0) {
      await new Promise((r) => setTimeout(r, 0));
    }

    if (frameIdx % 12 === 0) {
      const pct = Math.min(95, 46 + Math.round((frameIdx / totalFrames) * 49));
      onProgress?.(pct, `កំពុង Render វីដេអូដើមថ្មី ១០០% តាម Prompt (${pct}%)...`);
    }
  }

  const stopPromise = new Promise<Blob>((resolve) => {
    recorder.onstop = () => {
      resolve(new Blob(chunks, { type: "video/webm" }));
    };
  });

  recorder.stop();
  const videoBlob = await stopPromise;
  const videoUrl = URL.createObjectURL(videoBlob);

  if (customVideoEl) customVideoEl.pause();
  keepAliveController?.stop();
  try {
    await audioCtx.close();
  } catch {
    // ignore
  }

  onProgress?.(100, "បានបង្កើតវីដេអូ ១០០% តាម Prompt រួចរាល់!");

  return {
    videoUrl,
    videoBlob,
    mimeType: "video/webm",
    plan,
    totalDuration
  };
}
