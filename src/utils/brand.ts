import { BrandConfig } from "../types";
import { STUDIO_IMAGES } from "../data/studioAssets";

export const DEFAULT_JIKA_LOGO_URL = STUDIO_IMAGES.alienBaby;

export const DEFAULT_BRAND_CONFIG: BrandConfig = {
  brandName: "J.K StudioAi",
  copyrightNotice: "រក្សាសិទ្ធិផ្តាច់មុខដោយ J.K StudioAi",
  logoUrl: DEFAULT_JIKA_LOGO_URL,
  logoPosition: "bottom-right",
  logoScale: 1.0,
  logoOpacity: 0.96,
  showWatermark: true,
  badgeStyle: "modern"
};

const STORAGE_KEY = "jk_studioai_brand_v3";

export function getStoredBrandConfig(): BrandConfig {
  if (typeof window === "undefined") return DEFAULT_BRAND_CONFIG;
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return DEFAULT_BRAND_CONFIG;
    const parsed = JSON.parse(saved);
    const merged: BrandConfig = {
      ...DEFAULT_BRAND_CONFIG,
      ...parsed
    };
    if (merged.brandName === "JIKA Baby Studio" || merged.brandName === "JKBB") {
      merged.brandName = "J.K StudioAi";
    }
    if (merged.copyrightNotice === "រក្សាសិទ្ធិផ្តាច់មុខដោយ JIKA Baby Studio") {
      merged.copyrightNotice = "រក្សាសិទ្ធិផ្តាច់មុខដោយ J.K StudioAi";
    }
    return merged;
  } catch (err) {
    console.error("Failed to load brand config:", err);
    return DEFAULT_BRAND_CONFIG;
  }
}

export const getBrandConfig = getStoredBrandConfig;

export function saveBrandConfig(config: BrandConfig): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  } catch (err) {
    console.error("Failed to save brand config:", err);
  }
}

export function resetBrandConfig(): BrandConfig {
  if (typeof window !== "undefined") {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch (e) {
      console.error(e);
    }
  }
  return DEFAULT_BRAND_CONFIG;
}
