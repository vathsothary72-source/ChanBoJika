import {
  CinemaFilter,
  ResolutionPreset,
  BrandConfig,
  Scene,
  EraRealmId,
  CharacterIdentityProfile,
  CinemaFormat,
  TextMotionPreset,
  TextFontFamily,
  TextBgBoxStyle,
  StickerMotionPreset,
  VisualizerPresetId
} from "../types";
import { getCharacter } from "../data/characters";

export interface StickerOverlayFrame {
  image: HTMLImageElement;
  x?: number; // 0..1 normalized
  y?: number; // 0..1 normalized
  scale?: number;
  opacity?: number;
  rotation?: number; // degrees
  stickerMotion?: StickerMotionPreset;
  elapsedSec?: number;
  clipProgress?: number;
  label?: string;
}

export interface TextOverlayLayer {
  id?: string;
  text: string;
  characterName?: string;
  emotion?: string;
  x?: number; // 0..1 normalized
  y?: number; // 0..1 normalized
  scale?: number;
  opacity?: number;
  rotation?: number; // degrees
  fontFamily?: TextFontFamily;
  fontSize?: number;
  textColor?: string;
  strokeColor?: string;
  bgBoxStyle?: TextBgBoxStyle;
  textAlign?: "left" | "center" | "right";
  textMotion?: TextMotionPreset;
  clipProgress?: number; // 0..1
  elapsedSec?: number;
}

export interface VisualizerOverlayLayer {
  id?: string;
  presetId: VisualizerPresetId;
  x?: number;
  y?: number;
  scale?: number;
  opacity?: number;
  primaryColor?: string;
  secondaryColor?: string;
  elapsedSec?: number;
  audioEnergy?: number;
  label?: string;
}

export interface VisualizerPresetMeta {
  id: VisualizerPresetId;
  code: string;
  name: string;
  khmerName: string;
  primaryColor: string;
  secondaryColor: string;
}

export const VISUALIZER_PRESETS: VisualizerPresetMeta[] = [
  {
    id: "angkor_wat_ring",
    code: "20",
    name: "NEON HERITAGE ANGKOR-WAT RING",
    khmerName: "ប្រាសាទអង្គរភ្លើងអ៊ីយូតា",
    primaryColor: "#22D3EE",
    secondaryColor: "#E879F9"
  },
  {
    id: "neon_mesh_ring",
    code: "40",
    name: "NEON MESH RING",
    khmerName: "រង្វង់រលកពន្លឺ Mesh Neon",
    primaryColor: "#EC4899",
    secondaryColor: "#38BDF8"
  },
  {
    id: "neon_heritage_wave",
    code: "14",
    name: "NEON HERITAGE WAVE",
    khmerName: "រលកសំឡេងរំលេចពណ៌",
    primaryColor: "#22D3EE",
    secondaryColor: "#A855F7"
  },
  {
    id: "pulse_360_circle",
    code: "22",
    name: "J.K 360 NEON PULSE",
    khmerName: "រង្វង់ 360° Pulse",
    primaryColor: "#F8FAFC",
    secondaryColor: "#22D3EE"
  },
  {
    id: "particle_orb",
    code: "36",
    name: "COSMIC PARTICLE ORB",
    khmerName: "សកលភាគល្អិតភ្លឺច្បាស់",
    primaryColor: "#F472B6",
    secondaryColor: "#22D3EE"
  }
];

export const CINEMA_FILTERS: CinemaFilter[] = [
  {
    id: "pure_8k",
    name: "True 8K Alen Crisp",
    khmerName: "កម្រិតច្បាស់ 8K អនាគត (Alen Clarity)",
    description: "ពណ៌ភ្លឺច្បាស់ឥតខ្ចោះ ជាមួយពន្លឺអនាគតដិតលំអិតកម្រិត 8K UHD",
    cssFilter: "contrast(1.12) saturate(1.15) brightness(1.04)",
    canvasFilter: "contrast(112%) saturate(115%) brightness(104%)",
    grainIntensity: 0.02,
    vignette: 0.14
  },
  {
    id: "cyberpunk",
    name: "Alen Future Neon",
    khmerName: "ពន្លឺអនាគត Alen (Flux Neon)",
    description: "ពន្លឺអ៊ីយូតាបច្ចេកវិទ្យាអនាគត ខៀវ-ស្វាយ-មាស ភ្លឺចែងចាំង",
    cssFilter: "saturate(1.55) contrast(1.24) brightness(1.05)",
    canvasFilter: "saturate(155%) contrast(124%) brightness(105%)",
    grainIntensity: 0.06,
    vignette: 0.28
  },
  {
    id: "kodak_35mm",
    name: "Kodak 35mm Master",
    khmerName: "ហ្វីលភាពយន្ត Kodak 35mm",
    description: "ផ្តល់នូវកម្រិតពណ៌ភាពយន្តហូលីវូដ កក់ក្តៅ និងមានស្រមោលជ្រៅ",
    cssFilter: "contrast(1.16) saturate(1.18) sepia(0.12) brightness(1.02)",
    canvasFilter: "contrast(116%) saturate(118%) sepia(12%) brightness(102%)",
    grainIntensity: 0.14,
    vignette: 0.28
  },
  {
    id: "teal_orange",
    name: "Teal & Gold Blockbuster",
    khmerName: "ភាពយន្ត Teal & Gold (អង្គរអនាគត)",
    description: "ផ្ទៃខៀវកាឡាក់ស៊ី និងពន្លឺមាសប្រាសាទអង្គរច្បាស់ត្រដែត",
    cssFilter: "contrast(1.25) saturate(1.28) hue-rotate(-8deg) brightness(1.04)",
    canvasFilter: "contrast(125%) saturate(128%) hue-rotate(-8deg) brightness(104%)",
    grainIntensity: 0.1,
    vignette: 0.3
  },
  {
    id: "golden_hour",
    name: "Angkor Celestial Gold",
    khmerName: "ពន្លឺមាសអង្គរអស្ចារ្យ (Golden Angkor)",
    description: "ពន្លឺមាសដ៏រុងរឿង និងរំលេចសម្រស់តួអង្គឲ្យភ្លឺថ្លា",
    cssFilter: "sepia(0.18) saturate(1.3) contrast(1.14) brightness(1.06)",
    canvasFilter: "sepia(18%) saturate(130%) contrast(114%) brightness(106%)",
    grainIntensity: 0.08,
    vignette: 0.22
  },
  {
    id: "vintage_khmer",
    name: "Vintage Khmer 1960s-70s",
    khmerName: "កុនខ្មែរបុរាណទសវត្សរ៍ ៦០-៧០",
    description: "ស្ទីលភាពយន្តបុរាណខ្មែរ ពោរពេញដោយមនោសញ្ចេតនា",
    cssFilter: "sepia(0.42) contrast(1.22) saturate(0.85) brightness(0.96)",
    canvasFilter: "sepia(42%) contrast(122%) saturate(85%) brightness(96%)",
    grainIntensity: 0.32,
    vignette: 0.42
  },
  {
    id: "film_noir",
    name: "Dramatic Film Noir",
    khmerName: "សខ្មៅដិតអារម្មណ៍ (Film Noir)",
    description: "សខ្មៅបែបស៊ើបអង្កេត អាថ៌កំបាំង និងពោរពេញដោយភាពតានតឹង",
    cssFilter: "grayscale(1) contrast(1.4) brightness(0.95)",
    canvasFilter: "grayscale(100%) contrast(140%) brightness(95%)",
    grainIntensity: 0.25,
    vignette: 0.5
  }
];

export const RESOLUTION_PRESETS: ResolutionPreset[] = [
  {
    id: "8k_uhd",
    name: "8K Ultra HD (Cinema 16:9)",
    width: 7680,
    height: 4320,
    aspectRatio: "16:9",
    is8K: true,
    description: "កម្រិតច្បាស់ពិតប្រាកដ 7680 × 4320 (33.2 MegaPixels) សម្រាប់អេក្រង់ភាពយន្តខ្នាតធំ"
  },
  {
    id: "8k_vertical",
    name: "8K Vertical (TikTok / Reels 9:16)",
    width: 4320,
    height: 7680,
    aspectRatio: "9:16",
    is8K: true,
    description: "កម្រិតច្បាស់ពិតប្រាកដ 4320 × 7680 សម្រាប់វីដេអូទូរស័ព្ទ Ultra-HD"
  },
  {
    id: "4k_uhd",
    name: "4K UHD (Cinema 16:9)",
    width: 3840,
    height: 2160,
    aspectRatio: "16:9",
    is8K: false,
    description: "3840 × 2160 គុណភាពខ្ពស់ស្តង់ដារ YouTube 4K"
  },
  {
    id: "4k_vertical",
    name: "4K Vertical (TikTok / Shorts)",
    width: 2160,
    height: 3840,
    aspectRatio: "9:16",
    is8K: false,
    description: "2160 × 3840 សម្រាប់ Short-form Video"
  },
  {
    id: "1080p",
    name: "1080p Full HD",
    width: 1920,
    height: 1080,
    aspectRatio: "16:9",
    is8K: false,
    description: "1920 × 1080 ទំហំស្រាល លឿន ងាយស្រួលផ្ញើ"
  }
];

const imageLoadCache = new Map<string, HTMLImageElement>();

export function getCachedImage(src?: string, onLoad?: () => void): HTMLImageElement | null {
  if (!src) return null;
  const cached = imageLoadCache.get(src);
  if (cached) {
    if (!cached.complete && onLoad) {
      cached.addEventListener("load", onLoad, { once: true });
    }
    return cached;
  }
  const img = new Image();
  img.crossOrigin = "anonymous";
  if (onLoad) {
    img.addEventListener("load", onLoad, { once: true });
  }
  img.src = src;
  imageLoadCache.set(src, img);
  return img;
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/(\s+|[។!?])/);
  const lines: string[] = [];
  let currentLine = "";

  for (let i = 0; i < words.length; i++) {
    const testLine = currentLine + words[i];
    const metrics = ctx.measureText(testLine);
    if (metrics.width > maxWidth && currentLine.trim().length > 0) {
      lines.push(currentLine.trim());
      currentLine = words[i];
    } else {
      currentLine = testLine;
    }
  }
  if (currentLine.trim()) {
    lines.push(currentLine.trim());
  }
  return lines;
}

export async function renderMasterCanvasFrame(
  canvas: HTMLCanvasElement,
  scene: Scene,
  brandConfig: BrandConfig,
  filter: CinemaFilter,
  res: ResolutionPreset,
  backdropMedia?: HTMLImageElement | HTMLVideoElement | null,
  audioWaveProgress: number = 0,
  stickerOverlays: StickerOverlayFrame[] = [],
  activeEffectId?: string,
  _eraRealm?: EraRealmId,
  _characterBible?: Record<string, CharacterIdentityProfile>,
  cinemaFormat?: CinemaFormat,
  textLayers?: TextOverlayLayer[],
  fxIntensity: number = 1,
  videoLayerStyle?: { opacity?: number; scale?: number; rotation?: number },
  visualizerLayers?: VisualizerOverlayLayer[]
): Promise<void> {
  const width = res.width;
  const height = res.height;

  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const scale = width / 1920;
  const isVertical = height > width;
  const effectiveFormat: CinemaFormat =
    cinemaFormat || (isVertical ? "vertical_916" : "anamorphic_239");
  const isAnamorphic = !isVertical && effectiveFormat === "anamorphic_239";
  const matteH = isAnamorphic ? Math.round(height * 0.088) : 0;

  ctx.save();

  // 1. Draw Video or Image Backdrop Media (explicit null / undefined with no media renders pure NLE black)
  let drewBackdrop = false;
  const resolvedMedia = backdropMedia || null;

  const vOpacity = videoLayerStyle?.opacity ?? 1;
  const vScale = videoLayerStyle?.scale ?? 1;
  const vRot = ((videoLayerStyle?.rotation ?? 0) * Math.PI) / 180;

  if (resolvedMedia instanceof HTMLVideoElement) {
    if (resolvedMedia.readyState >= 2 && resolvedMedia.videoWidth > 0) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, vOpacity));
      ctx.translate(width / 2, height / 2);
      if (vRot !== 0) ctx.rotate(vRot);
      if (vScale !== 1) ctx.scale(vScale, vScale);
      const hRatio = width / resolvedMedia.videoWidth;
      const vRatio = height / resolvedMedia.videoHeight;
      const ratio = Math.max(hRatio, vRatio);
      const drawW = resolvedMedia.videoWidth * ratio;
      const drawH = resolvedMedia.videoHeight * ratio;
      ctx.drawImage(
        resolvedMedia,
        0,
        0,
        resolvedMedia.videoWidth,
        resolvedMedia.videoHeight,
        -drawW / 2,
        -drawH / 2,
        drawW,
        drawH
      );
      ctx.restore();
      drewBackdrop = true;
    }
  } else if (resolvedMedia && resolvedMedia.complete && resolvedMedia.naturalWidth > 0) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, vOpacity));
    ctx.translate(width / 2, height / 2);
    if (vRot !== 0) ctx.rotate(vRot);
    if (vScale !== 1) ctx.scale(vScale, vScale);
    const hRatio = width / resolvedMedia.naturalWidth;
    const vRatio = height / resolvedMedia.naturalHeight;
    const ratio = Math.max(hRatio, vRatio);
    const drawW = resolvedMedia.naturalWidth * ratio;
    const drawH = resolvedMedia.naturalHeight * ratio;
    ctx.drawImage(
      resolvedMedia,
      0,
      0,
      resolvedMedia.naturalWidth,
      resolvedMedia.naturalHeight,
      -drawW / 2,
      -drawH / 2,
      drawW,
      drawH
    );
    ctx.restore();
    drewBackdrop = true;
  }

  if (!drewBackdrop) {
    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, width, height);
  }

  // Optional Flux FX Layers driven by Timeline FX track
  const fxAlpha = Math.max(0.15, Math.min(1.5, fxIntensity));
  const fxPhase = audioWaveProgress * Math.PI * 2;
  if (activeEffectId === "hologram_scan") {
    ctx.save();
    ctx.strokeStyle = `rgba(34, 211, 238, ${0.18 * fxAlpha})`;
    ctx.lineWidth = Math.max(1, 2 * scale);
    const step = 12 * scale;
    for (let y = 0; y < height; y += step * 2) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }
    const scanY = ((audioWaveProgress * 1.5) % 1) * height;
    const scanGrad = ctx.createLinearGradient(0, scanY - 40 * scale, 0, scanY + 40 * scale);
    scanGrad.addColorStop(0, "rgba(34, 211, 238, 0)");
    scanGrad.addColorStop(0.5, `rgba(103, 232, 249, ${0.28 * fxAlpha})`);
    scanGrad.addColorStop(1, "rgba(34, 211, 238, 0)");
    ctx.fillStyle = scanGrad;
    ctx.fillRect(0, scanY - 40 * scale, width, 80 * scale);
    ctx.restore();
  } else if (activeEffectId === "quantum_grid") {
    ctx.save();
    ctx.strokeStyle = `rgba(34, 211, 238, ${0.15 * fxAlpha})`;
    ctx.lineWidth = Math.max(1, 1.5 * scale);
    const grid = 64 * scale;
    for (let x = 0; x < width; x += grid) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
    for (let y = 0; y < height; y += grid) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }
    ctx.restore();
  } else if (activeEffectId === "angkor_aura") {
    const pulse = 0.8 + 0.2 * Math.sin(fxPhase);
    const aura = ctx.createRadialGradient(
      width / 2,
      height / 2,
      width * 0.08,
      width / 2,
      height / 2,
      width * 0.62
    );
    aura.addColorStop(0, `rgba(250, 204, 21, ${0.16 * fxAlpha * pulse})`);
    aura.addColorStop(0.55, `rgba(245, 158, 11, ${0.08 * fxAlpha})`);
    aura.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, width, height);
  } else if (activeEffectId === "club_lasers") {
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    const beams = [
      { ox: 0.2, angle: Math.sin(fxPhase * 2) * 0.55 + 0.35, color: "rgba(34, 211, 238," },
      { ox: 0.5, angle: Math.cos(fxPhase * 1.5) * 0.65, color: "rgba(217, 70, 239," },
      { ox: 0.8, angle: Math.sin(fxPhase * 2.3 + 1.2) * 0.55 - 0.35, color: "rgba(250, 204, 21," }
    ];
    for (const b of beams) {
      const startX = width * b.ox;
      const spread = width * 0.14;
      const targetX = startX + Math.tan(b.angle) * height;
      const grad = ctx.createLinearGradient(startX, 0, targetX, height);
      grad.addColorStop(0, `${b.color}${0.38 * fxAlpha})`);
      grad.addColorStop(1, `${b.color}0)`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(startX, 0);
      ctx.lineTo(targetX - spread, height);
      ctx.lineTo(targetX + spread, height);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  } else if (activeEffectId === "cyber_glitch") {
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    const bands = 5;
    for (let i = 0; i < bands; i++) {
      const y = ((Math.sin(fxPhase * 3 + i * 1.9) * 0.5 + 0.5) * height) | 0;
      const h = (12 + (i % 3) * 14) * scale;
      ctx.fillStyle = i % 2 === 0 ? `rgba(34, 211, 238, ${0.14 * fxAlpha})` : `rgba(244, 63, 94, ${0.14 * fxAlpha})`;
      ctx.fillRect(0, y, width, h);
    }
    ctx.restore();
  } else if (activeEffectId === "triangle_tunnel_red") {
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    const cx = width * 0.5;
    const cy = height * 0.5;
    const maxR = Math.max(width, height) * 0.62;
    for (let i = 0; i < 10; i++) {
      const z = ((i / 10) + (fxPhase * 0.18)) % 1;
      const r = 24 + Math.pow(z, 2) * maxR;
      const rot = (1 - z) * 1.2 + fxPhase * 0.25;
      ctx.strokeStyle = i % 2 === 0 ? `rgba(239, 68, 68, ${0.42 * fxAlpha * (1 - z * 0.5)})` : `rgba(255, 30, 86, ${0.34 * fxAlpha})`;
      ctx.lineWidth = (2 + z * 5) * scale;
      ctx.beginPath();
      for (let v = 0; v < 3; v++) {
        const a = rot + (v * Math.PI * 2) / 3 - Math.PI / 2;
        const px = cx + Math.cos(a) * r;
        const py = cy + Math.sin(a) * r;
        if (v === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
    }
    ctx.restore();
  } else if (activeEffectId === "trippy_checker_neon") {
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    const cx = width * 0.5;
    const cy = height * 0.5;
    const cols = ["rgba(34,211,238,", "rgba(250,204,21,", "rgba(236,72,153,"];
    for (let r = 0; r < 6; r++) {
      const phase = fxPhase * 0.7 + r * 1.05;
      const col = cols[r % cols.length];
      ctx.strokeStyle = `${col}${0.36 * fxAlpha})`;
      ctx.lineWidth = (3 + (r % 2) * 2) * scale;
      ctx.beginPath();
      for (let s = 0; s <= 18; s++) {
        const u = s / 18;
        const rad = (0.1 + u * 0.55) * Math.max(width, height);
        const ang = phase + u * 3.1 + Math.sin(fxPhase + u * 4) * 0.35;
        const px = cx + Math.cos(ang) * rad;
        const py = cy + Math.sin(ang) * rad;
        if (s === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
    ctx.restore();
  } else if (activeEffectId === "anyma_sphere_dome") {
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    const cx = width * 0.5;
    const cy = height * 0.45;
    const pulse = 0.92 + Math.sin(fxPhase * 2) * 0.08;
    const r = Math.min(width, height) * 0.36 * pulse;
    ctx.strokeStyle = `rgba(56, 189, 248, ${0.42 * fxAlpha})`;
    ctx.lineWidth = 4 * scale;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = `rgba(244, 63, 94, ${0.32 * fxAlpha})`;
    ctx.lineWidth = 2.5 * scale;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.82, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  } else if (activeEffectId === "anamorphic_bloom_flare") {
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    const cy = height * 0.48;
    const streak = ctx.createLinearGradient(0, cy, width, cy);
    streak.addColorStop(0, "rgba(0,0,0,0)");
    streak.addColorStop(0.5, `rgba(34, 211, 238, ${0.28 * fxAlpha})`);
    streak.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = streak;
    ctx.fillRect(0, cy - 18 * scale, width, 36 * scale);
    ctx.restore();
  }

  // 2. Cinematic Vignette
  if (filter.vignette > 0) {
    const vignetteGrad = ctx.createRadialGradient(
      width / 2,
      height / 2,
      Math.min(width, height) * 0.25,
      width / 2,
      height / 2,
      Math.max(width, height) * 0.74
    );
    vignetteGrad.addColorStop(0, "rgba(0,0,0,0)");
    vignetteGrad.addColorStop(0.7, `rgba(2,6,18,${filter.vignette * 0.45})`);
    vignetteGrad.addColorStop(1, `rgba(2,4,12,${filter.vignette * 0.92})`);
    ctx.fillStyle = vignetteGrad;
    ctx.fillRect(0, 0, width, height);
  }

  // 3. Draw Real Image Sticker Overlays onto Video Frame (with Motion & Rotation)
  for (const st of stickerOverlays) {
    if (!st.image || !st.image.complete || st.image.naturalWidth <= 0) continue;
    const tSec = st.elapsedSec ?? audioWaveProgress * 10;
    let motionScale = 1;
    let motionY = 0;
    let motionRot = 0;

    if (st.stickerMotion === "float") {
      motionY = Math.sin(tSec * 2.6) * 16 * scale;
    } else if (st.stickerMotion === "pulse") {
      motionScale = 1 + Math.sin(tSec * 4.5) * 0.08;
    } else if (st.stickerMotion === "spin_slow") {
      motionRot = (tSec * 0.55) % (Math.PI * 2);
    }

    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, st.opacity ?? 0.95));
    const baseSize = Math.min(width, height) * 0.18 * (st.scale ?? 1) * motionScale;
    const aspect = st.image.naturalWidth / st.image.naturalHeight;
    const drawW = aspect >= 1 ? baseSize : baseSize * aspect;
    const drawH = aspect >= 1 ? baseSize / aspect : baseSize;
    const cx = (st.x ?? 0.14) * width;
    const cy = Math.max(matteH + drawH / 2 + 10 * scale, (st.y ?? 0.24) * height) + motionY;

    ctx.translate(cx, cy);
    const totalRot = (((st.rotation ?? 0) * Math.PI) / 180) + motionRot;
    if (totalRot !== 0) ctx.rotate(totalRot);

    ctx.shadowColor = "rgba(34, 211, 238, 0.55)";
    ctx.shadowBlur = 20 * scale;
    ctx.beginPath();
    ctx.roundRect(-drawW / 2, -drawH / 2, drawW, drawH, 20 * scale);
    ctx.clip();
    ctx.drawImage(st.image, -drawW / 2, -drawH / 2, drawW, drawH);
    ctx.restore();
  }

  // 3B. Neon Audio Visualizer Layers (matching J.K StudioAi Pro Visualizers)
  if (Array.isArray(visualizerLayers) && visualizerLayers.length > 0) {
    for (const vis of visualizerLayers) {
      const tSec = vis.elapsedSec ?? audioWaveProgress * 10;
      const energy = Math.max(0.25, Math.min(1.6, vis.audioEnergy ?? 0.85));
      const c1 = vis.primaryColor || "#22D3EE";
      const c2 = vis.secondaryColor || "#E879F9";
      const cx = (vis.x ?? 0.5) * width;
      const cy = (vis.y ?? (isVertical ? 0.52 : 0.5)) * height;
      const vScale = vis.scale ?? 1;
      const baseR = Math.min(width, height) * 0.21 * vScale;

      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, vis.opacity ?? 0.94));
      ctx.translate(cx, cy);
      ctx.globalCompositeOperation = "screen";

      if (vis.presetId === "angkor_wat_ring") {
        // Luminous neon Angkor Wat silhouette + mirrored vertical beat spectrum
        const grad = ctx.createLinearGradient(-baseR, 0, baseR, 0);
        grad.addColorStop(0, c1);
        grad.addColorStop(0.5, c2);
        grad.addColorStop(1, c1);

        ctx.strokeStyle = grad;
        ctx.shadowColor = c2;
        ctx.shadowBlur = 22 * scale;
        ctx.lineWidth = Math.max(2, 3.2 * scale);

        // Stepped Angkor towers silhouette above center
        ctx.beginPath();
        const towerBaseY = -baseR * 0.14;
        ctx.moveTo(-baseR * 0.95, towerBaseY);
        ctx.lineTo(-baseR * 0.72, towerBaseY);
        ctx.lineTo(-baseR * 0.62, towerBaseY - baseR * 0.42);
        ctx.lineTo(-baseR * 0.5, towerBaseY);
        ctx.lineTo(-baseR * 0.34, towerBaseY);
        ctx.lineTo(-baseR * 0.25, towerBaseY - baseR * 0.58);
        ctx.lineTo(-baseR * 0.15, towerBaseY);
        ctx.lineTo(-baseR * 0.09, towerBaseY);
        ctx.lineTo(0, towerBaseY - baseR * 0.92 - Math.sin(tSec * 4) * 6 * scale);
        ctx.lineTo(baseR * 0.09, towerBaseY);
        ctx.lineTo(baseR * 0.15, towerBaseY);
        ctx.lineTo(baseR * 0.25, towerBaseY - baseR * 0.58);
        ctx.lineTo(baseR * 0.34, towerBaseY);
        ctx.lineTo(baseR * 0.5, towerBaseY);
        ctx.lineTo(baseR * 0.62, towerBaseY - baseR * 0.42);
        ctx.lineTo(baseR * 0.72, towerBaseY);
        ctx.lineTo(baseR * 0.95, towerBaseY);
        ctx.stroke();

        // Neon mirrored spectrum bars below silhouette
        const bars = 34;
        const spanW = baseR * 1.9;
        for (let i = 0; i < bars; i++) {
          const norm = i / (bars - 1);
          const bx = -spanW / 2 + norm * spanW;
          const wave =
            Math.abs(Math.sin(tSec * 5.4 + i * 0.52) * Math.cos(tSec * 2.8 - i * 0.27)) *
            energy;
          const bh = (0.1 + wave * 0.48) * baseR;
          ctx.strokeStyle = i % 2 === 0 ? c1 : c2;
          ctx.lineWidth = Math.max(2, (spanW / bars) * 0.45);
          ctx.beginPath();
          ctx.moveTo(bx, baseR * 0.15 - bh * 0.5);
          ctx.lineTo(bx, baseR * 0.15 + bh * 0.5);
          ctx.stroke();
        }

        // Play ring emblem at bottom center
        const pulseR = baseR * (0.28 + Math.sin(tSec * 6) * 0.03 * energy);
        ctx.strokeStyle = c2;
        ctx.lineWidth = 3 * scale;
        ctx.beginPath();
        ctx.arc(0, baseR * 0.72, pulseR, 0, Math.PI * 2);
        ctx.stroke();
      } else if (vis.presetId === "neon_mesh_ring") {
        // Multi-ring undulating energy mesh circle
        const rings = 4;
        const pts = 72;
        for (let r = 0; r < rings; r++) {
          ctx.strokeStyle = r % 2 === 0 ? c1 : c2;
          ctx.shadowColor = r % 2 === 0 ? c1 : c2;
          ctx.shadowBlur = 16 * scale;
          ctx.lineWidth = Math.max(1.5, (2.8 - r * 0.4) * scale);
          ctx.beginPath();
          for (let i = 0; i <= pts; i++) {
            const a = (i / pts) * Math.PI * 2;
            const wobble =
              Math.sin(a * (5 + r) + tSec * (3.2 + r * 0.7)) * (12 + r * 5) * scale * energy;
            const rad = baseR * (0.78 + r * 0.08) + wobble;
            const px = Math.cos(a) * rad;
            const py = Math.sin(a) * rad;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.stroke();
        }
      } else if (vis.presetId === "neon_heritage_wave") {
        // Dual layered glowing audio waveform ribbon
        const widthSpan = baseR * 2.5;
        for (let layer = 0; layer < 2; layer++) {
          ctx.strokeStyle = layer === 0 ? c1 : c2;
          ctx.shadowColor = layer === 0 ? c1 : c2;
          ctx.shadowBlur = 18 * scale;
          ctx.lineWidth = Math.max(2, (3.6 - layer) * scale);
          ctx.beginPath();
          const steps = 64;
          for (let i = 0; i <= steps; i++) {
            const p = i / steps;
            const x = (p - 0.5) * widthSpan;
            const envelope = Math.sin(p * Math.PI);
            const y =
              Math.sin(p * 14 + tSec * (4.5 + layer * 1.4)) *
              Math.cos(p * 6 - tSec * 2.5) *
              baseR *
              0.42 *
              envelope *
              energy;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
      } else if (vis.presetId === "pulse_360_circle") {
        // Crisp 360-degree radial bars around center studio monogram
        const spokes = 48;
        for (let i = 0; i < spokes; i++) {
          const a = (i / spokes) * Math.PI * 2 + tSec * 0.35;
          const amp = (0.12 + Math.abs(Math.sin(tSec * 6.2 + i * 0.6)) * 0.35 * energy) * baseR;
          const r1 = baseR * 0.62;
          const r2 = r1 + amp;
          ctx.strokeStyle = i % 3 === 0 ? c2 : c1;
          ctx.shadowColor = c2;
          ctx.shadowBlur = 12 * scale;
          ctx.lineWidth = Math.max(2, 3 * scale);
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * r1, Math.sin(a) * r1);
          ctx.lineTo(Math.cos(a) * r2, Math.sin(a) * r2);
          ctx.stroke();
        }
        ctx.strokeStyle = c1;
        ctx.lineWidth = 2.5 * scale;
        ctx.beginPath();
        ctx.arc(0, 0, baseR * 0.56, 0, Math.PI * 2);
        ctx.stroke();

        ctx.font = `800 ${Math.round(baseR * 0.24)}px 'Cinzel Decorative', serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = c1;
        ctx.fillText("J.K", 0, 0);
      } else {
        // particle_orb: 3D dotted sphere + orbiting glow particles
        const dots = 56;
        for (let i = 0; i < dots; i++) {
          const phi = Math.acos(1 - (2 * (i + 0.5)) / dots);
          const theta = Math.PI * (1 + Math.sqrt(5)) * i + tSec * 1.1;
          const radial = baseR * (0.72 + Math.sin(tSec * 3.5 + i) * 0.14 * energy);
          const px = radial * Math.sin(phi) * Math.cos(theta);
          const py = radial * Math.cos(phi);
          const pz = radial * Math.sin(phi) * Math.sin(theta);
          const dotSize = Math.max(1.5, ((pz / baseR + 1.5) * 2.5) * scale);
          ctx.fillStyle = i % 2 === 0 ? c1 : c2;
          ctx.shadowColor = i % 2 === 0 ? c1 : c2;
          ctx.shadowBlur = 10 * scale;
          ctx.beginPath();
          ctx.arc(px, py, dotSize, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.restore();
    }
  }

  // 4. CapCut-Style Text Motion & Typography Layers (renders over BOTH video and static scenes)
  const paddingX = width * (isVertical ? 0.08 : 0.06);
  const topY = matteH + height * (isVertical ? 0.045 : 0.05);

  if (Array.isArray(textLayers) && textLayers.length > 0) {
    for (const layer of textLayers) {
      const rawText = (layer.text || "").trim();
      if (!rawText) continue;

      const progress = Math.max(0, Math.min(1, layer.clipProgress ?? 0.5));
      const elapsed = layer.elapsedSec ?? progress * 4;
      const motion = layer.textMotion || "none";

      let motionAlpha = 1;
      let motionScale = 1;
      let motionOffsetY = 0;
      let displayText = rawText;

      if (motion === "fade_pop") {
        const enter = Math.min(1, progress / 0.18);
        const exit = progress > 0.88 ? Math.max(0, (1 - progress) / 0.12) : 1;
        const ease = 1 - Math.pow(1 - enter, 3);
        motionAlpha = Math.min(ease, exit);
        motionScale = 0.65 + 0.35 * ease;
      } else if (motion === "slide_up") {
        const enter = Math.min(1, progress / 0.2);
        const ease = 1 - Math.pow(1 - enter, 3);
        motionAlpha = ease;
        motionOffsetY = (1 - ease) * 60 * scale;
      } else if (motion === "typewriter") {
        const revealP = Math.min(1, progress / 0.72);
        const count = Math.max(1, Math.ceil(rawText.length * revealP));
        displayText = rawText.slice(0, count);
      } else if (motion === "neon_pulse") {
        motionScale = 1 + Math.sin(elapsed * 5.2) * 0.045;
      } else if (motion === "zoom_bounce") {
        const enter = Math.min(1, progress / 0.3);
        const overshoot = enter < 1 ? 1 + Math.sin(enter * Math.PI * 2.5) * Math.exp(-enter * 4) * 0.28 : 1;
        motionScale = Math.max(0.2, enter * overshoot);
      }

      const fontSpec =
        layer.fontFamily === "angkor"
          ? "'Cinzel Decorative', 'Moul', serif"
          : layer.fontFamily === "orbitron"
          ? "'Cinzel Decorative', 'Cormorant Garamond', 'Moul', serif"
          : "'Cormorant Garamond', 'Moulpali', serif";

      const baseFontSize = (layer.fontSize ?? (isVertical ? 40 : 42)) * scale;
      const layerScale = (layer.scale ?? 1) * motionScale;
      const cx = (layer.x ?? 0.5) * width;
      const cy = (layer.y ?? (isVertical ? 0.78 : 0.82)) * height + motionOffsetY;

      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, (layer.opacity ?? 1) * motionAlpha));
      ctx.translate(cx, cy);
      if (layer.rotation) ctx.rotate((layer.rotation * Math.PI) / 180);
      ctx.scale(layerScale, layerScale);

      ctx.font = `700 ${Math.round(baseFontSize)}px ${fontSpec}`;
      ctx.textAlign = layer.textAlign || "center";
      ctx.textBaseline = "middle";

      const maxLineW = width * 0.84;
      const lines = wrapText(ctx, displayText, maxLineW).slice(0, 3);
      const lineH = baseFontSize * 1.38;
      const totalBlockH = lines.length * lineH;
      const maxMeasuredW = Math.max(
        120 * scale,
        ...lines.map((ln) => ctx.measureText(ln).width)
      );

      // Optional CapCut Background Box Style
      const boxStyle = layer.bgBoxStyle || "none";
      if (boxStyle !== "none") {
        const padX = 28 * scale;
        const padY = 16 * scale;
        const boxW = maxMeasuredW + padX * 2;
        const boxH = totalBlockH + padY * 2;
        const alignShiftX =
          ctx.textAlign === "left" ? boxW / 2 - padX : ctx.textAlign === "right" ? -boxW / 2 + padX : 0;

        ctx.save();
        if (boxStyle === "pill_dark") {
          ctx.fillStyle = "rgba(4, 8, 20, 0.78)";
          ctx.strokeStyle = "rgba(148, 163, 184, 0.35)";
        } else if (boxStyle === "neon_glass") {
          ctx.fillStyle = "rgba(8, 24, 52, 0.72)";
          ctx.strokeStyle = "rgba(34, 211, 238, 0.85)";
          ctx.shadowColor = "rgba(34, 211, 238, 0.55)";
          ctx.shadowBlur = 18 * scale;
        } else {
          // gold_banner
          ctx.fillStyle = "rgba(28, 18, 4, 0.82)";
          ctx.strokeStyle = "rgba(250, 204, 21, 0.9)";
          ctx.shadowColor = "rgba(250, 204, 21, 0.45)";
          ctx.shadowBlur = 16 * scale;
        }
        ctx.lineWidth = 2.5 * scale;
        ctx.beginPath();
        ctx.roundRect(alignShiftX - boxW / 2, -boxH / 2, boxW, boxH, 16 * scale);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      const startY = -((lines.length - 1) * lineH) / 2;
      lines.forEach((line, idx) => {
        const yPos = startY + idx * lineH;
        ctx.lineWidth = Math.max(4, 6.5 * scale);
        ctx.lineJoin = "round";
        ctx.strokeStyle = layer.strokeColor || "rgba(2, 4, 12, 0.95)";

        if (motion === "neon_pulse") {
          ctx.shadowColor = layer.textColor || "#22D3EE";
          ctx.shadowBlur = (22 + Math.sin(elapsed * 5.2) * 10) * scale;
        } else {
          ctx.shadowColor = "rgba(0, 0, 0, 0.65)";
          ctx.shadowBlur = 10 * scale;
        }

        ctx.strokeText(line, 0, yPos);

        if (motion === "karaoke_glow") {
          const lineW = Math.max(100 * scale, ctx.measureText(line).width);
          const grad = ctx.createLinearGradient(-lineW / 2, yPos, lineW / 2, yPos);
          const sweep = Math.max(0.05, Math.min(0.95, progress));
          grad.addColorStop(0, "#FDE047");
          grad.addColorStop(Math.max(0, sweep - 0.04), "#22D3EE");
          grad.addColorStop(sweep, layer.textColor || "#FFFFFF");
          grad.addColorStop(1, "rgba(248, 250, 252, 0.65)");
          ctx.fillStyle = grad;
        } else {
          ctx.fillStyle = layer.textColor || "#F8FAFC";
        }
        ctx.fillText(line, 0, yPos);
      });

      ctx.restore();
    }
  } else if (!textLayers && !(resolvedMedia instanceof HTMLVideoElement) && scene.text && scene.text.trim()) {
    const char = getCharacter(scene.characterId);
    const subAreaBottom = height - matteH - 22 * scale;
    const subGradH = height * 0.26;
    const subGrad = ctx.createLinearGradient(0, height - matteH - subGradH, 0, height - matteH);
    subGrad.addColorStop(0, "rgba(2, 4, 12, 0)");
    subGrad.addColorStop(0.55, "rgba(2, 4, 12, 0.58)");
    subGrad.addColorStop(1, "rgba(2, 4, 12, 0.9)");
    ctx.fillStyle = subGrad;
    ctx.fillRect(0, height - matteH - subGradH, width, subGradH);

    ctx.save();
    ctx.textAlign = "center";
    ctx.font = `bold ${Math.round((isVertical ? 26 : 24) * scale)}px 'Cinzel Decorative', 'Moul', serif`;
    ctx.lineWidth = Math.max(3, 5 * scale);
    ctx.strokeStyle = "rgba(2, 4, 12, 0.92)";
    const speakerLabel = `${char.khmerName} • ${scene.emotion || "ធម្មជាតិ"}`;
    const speakerY = subAreaBottom - (isVertical ? 118 : 96) * scale;
    ctx.strokeText(speakerLabel, width / 2, speakerY);
    ctx.fillStyle = "#FDE047";
    ctx.fillText(speakerLabel, width / 2, speakerY);

    ctx.font = `600 ${Math.round((isVertical ? 34 : 34) * scale)}px 'Cormorant Garamond', 'Moulpali', serif`;
    const lines = wrapText(ctx, scene.text, width - paddingX * 2.2).slice(0, 2);
    const lineHeight = (isVertical ? 48 : 44) * scale;
    const textStartY = speakerY + 46 * scale;
    lines.forEach((line, idx) => {
      const yPos = textStartY + idx * lineHeight;
      ctx.lineWidth = Math.max(4, 6 * scale);
      ctx.strokeStyle = "rgba(2, 4, 12, 0.94)";
      ctx.strokeText(line, width / 2, yPos);
      ctx.fillStyle = "#F8FAFC";
      ctx.fillText(line, width / 2, yPos);
    });
    ctx.restore();
  }

  // 5. Anamorphic 2.39:1 Theatrical Letterbox Matte Bars (when widescreen anamorphic)
  if (matteH > 0) {
    ctx.fillStyle = "#020409";
    ctx.fillRect(0, 0, width, matteH);
    ctx.fillRect(0, height - matteH, width, matteH);
    ctx.fillStyle = "rgba(103, 232, 249, 0.16)";
    ctx.fillRect(0, matteH, width, Math.max(1, scale));
    ctx.fillRect(0, height - matteH - 1, width, Math.max(1, scale));
  }

  // 6. Subtle Brand Watermark ("JIKA Baby Studio")
  if (brandConfig.showWatermark) {
    ctx.save();
    ctx.globalAlpha = Math.min(0.88, brandConfig.logoOpacity);

    const brandText = brandConfig.brandName ? brandConfig.brandName.toUpperCase() : "J.K STUDIOAI";
    const copyright = brandConfig.copyrightNotice || "រក្សាសិទ្ធិផ្តាច់មុខដោយ J.K StudioAi";

    const badgeW = (isVertical ? 360 : 410) * scale * brandConfig.logoScale;
    const badgeH = 72 * scale * brandConfig.logoScale;

    let bX = width - paddingX - badgeW;
    let bY = topY;

    if (brandConfig.logoPosition === "top-left") {
      bX = paddingX;
      bY = topY;
    } else if (brandConfig.logoPosition === "top-right") {
      bX = width - paddingX - badgeW;
      bY = topY;
    } else if (brandConfig.logoPosition === "bottom-left") {
      bX = paddingX;
      bY = height - matteH - badgeH - 16 * scale;
    } else if (brandConfig.logoPosition === "bottom-right") {
      bX = width - paddingX - badgeW;
      bY = height - matteH - badgeH - 16 * scale;
    } else if (brandConfig.logoPosition === "center") {
      bX = (width - badgeW) / 2;
      bY = topY;
    }

    ctx.fillStyle = "rgba(6, 11, 25, 0.68)";
    ctx.strokeStyle = "rgba(56, 189, 248, 0.45)";
    ctx.lineWidth = 2 * scale;
    ctx.beginPath();
    ctx.roundRect(bX, bY, badgeW, badgeH, 14 * scale);
    ctx.fill();
    ctx.stroke();

    let textOffsetX = 18 * scale;
    if (brandConfig.logoUrl) {
      const logoImg = getCachedImage(brandConfig.logoUrl);
      if (logoImg && logoImg.complete && logoImg.naturalWidth > 0) {
        const logoSize = 48 * scale * brandConfig.logoScale;
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(bX + 12 * scale, bY + (badgeH - logoSize) / 2, logoSize, logoSize, 10 * scale);
        ctx.clip();
        ctx.drawImage(logoImg, bX + 12 * scale, bY + (badgeH - logoSize) / 2, logoSize, logoSize);
        ctx.restore();
        textOffsetX = 72 * scale;
      }
    }

    ctx.font = `bold ${Math.round(17 * scale * brandConfig.logoScale)}px 'Cinzel Decorative', 'Moul', serif`;
    ctx.fillStyle = "#67E8F9";
    ctx.fillText(brandText, bX + textOffsetX, bY + 30 * scale * brandConfig.logoScale);

    ctx.font = `600 ${Math.round(12 * scale * brandConfig.logoScale)}px 'Cormorant Garamond', 'Moulpali', serif`;
    ctx.fillStyle = "#FDE047";
    ctx.fillText(copyright, bX + textOffsetX, bY + 53 * scale * brandConfig.logoScale);

    ctx.restore();
  }

  ctx.restore();
}

export function downloadTrue8KPNG(
  canvas: HTMLCanvasElement,
  filename: string = "jika_baby_studio_8k.png"
): Promise<void> {
  return new Promise((resolve) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          resolve();
          return;
        }
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        resolve();
      },
      "image/png",
      1.0
    );
  });
}
