import { StudioThemeId } from "../types";

export interface StudioThemeOption {
  id: StudioThemeId;
  name: string;
  khmerName: string;
  shortLabel: string;
  isDark: boolean;
  swatchPrimary: string;
  swatchAccent: string;
}

export const STUDIO_THEMES: StudioThemeOption[] = [
  {
    id: "alen_dark",
    name: "Alen Neon Dark",
    khmerName: "រាត្រីអនាគត Alen Neon",
    shortLabel: "Alen Dark",
    isDark: true,
    swatchPrimary: "#040711",
    swatchAccent: "#22D3EE"
  },
  {
    id: "midnight_cyan",
    name: "Midnight Cyber Cyan",
    khmerName: "ផ្ទៃខៀវជ្រៅ Cyber Cyan",
    shortLabel: "Cyber Cyan",
    isDark: true,
    swatchPrimary: "#021426",
    swatchAccent: "#38BDF8"
  },
  {
    id: "angkor_gold",
    name: "Angkor Imperial Gold",
    khmerName: "មាសប្រាសាទ Angkor Gold",
    shortLabel: "Angkor Gold",
    isDark: true,
    swatchPrimary: "#140E08",
    swatchAccent: "#FBBF24"
  },
  {
    id: "daylight_studio",
    name: "Daylight Studio Pro",
    khmerName: "ពន្លឺថ្ងៃស្អាត Daylight Light",
    shortLabel: "Daylight",
    isDark: false,
    swatchPrimary: "#F1F5F9",
    swatchAccent: "#0284C7"
  }
];

const THEME_STORAGE_KEY = "jk_studio_theme_style_v1";

export function getThemeOption(id: StudioThemeId | string): StudioThemeOption {
  return STUDIO_THEMES.find((t) => t.id === id) || STUDIO_THEMES[0];
}

export function getStoredStudioTheme(): StudioThemeId {
  try {
    const raw = localStorage.getItem(THEME_STORAGE_KEY);
    if (raw && STUDIO_THEMES.some((t) => t.id === raw)) {
      return raw as StudioThemeId;
    }
  } catch {
    // ignore storage errors
  }
  return "alen_dark";
}

export function applyStudioTheme(themeId: StudioThemeId): StudioThemeOption {
  const option = getThemeOption(themeId);
  try {
    localStorage.setItem(THEME_STORAGE_KEY, option.id);
  } catch {
    // ignore storage errors
  }
  if (typeof document !== "undefined") {
    const root = document.documentElement;
    root.dataset.studioTheme = option.id;
    root.classList.toggle("dark", option.isDark);
    root.style.colorScheme = option.isDark ? "dark" : "light";
  }
  return option;
}
