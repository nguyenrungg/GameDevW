export type Quality = "low" | "medium" | "high";

export interface Settings {
  quality: Quality;
  /** 0.2 - 3. */
  sensitivity: number;
  invertY: boolean;
  showStats: boolean;
  /** Loudness, 0 - 1: everything, then its two parts. */
  volume: number;
  effects: number;
  ambience: number;
  /** Share of the pixels in each direction that is really drawn, 0.5 - 1. */
  scale: number;
  /** Go to full screen when a game begins. A page may only do that after a click. */
  fullscreen: boolean;
  /** No moving panels, no pulsing warnings, no shaking camera. */
  reduceMotion: boolean;
}

const KEY = "its.settings";
export const defaultSettings: Settings = { quality: "medium", sensitivity: 1, invertY: false, showStats: true, volume: 0.8, effects: 1, ambience: 0.7, scale: 1, fullscreen: false, reduceMotion: false };

const between = (v: unknown, min: number, max: number, otherwise: number) => (typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : otherwise);

export function loadSettings(): Settings {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<Settings>;
    return {
      quality: raw.quality === "low" || raw.quality === "high" ? raw.quality : "medium",
      sensitivity: between(raw.sensitivity, 0.2, 3, 1),
      invertY: raw.invertY === true,
      showStats: raw.showStats !== false,
      // Missing in settings saved before the game had sound.
      volume: between(raw.volume, 0, 1, defaultSettings.volume),
      effects: between(raw.effects, 0, 1, defaultSettings.effects),
      ambience: between(raw.ambience, 0, 1, defaultSettings.ambience),
      scale: between(raw.scale, 0.5, 1, 1),
      fullscreen: raw.fullscreen === true,
      reduceMotion: raw.reduceMotion === true,
    };
  } catch {
    return defaultSettings;
  }
}

export function saveSettings(s: Settings): void {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage can be blocked; settings then last one visit */ }
}
