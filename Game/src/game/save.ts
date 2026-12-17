import type { CampaignData } from "./campaign";
import type { MissionState } from "./missions";

const KEY = "neon-tokyo.save.v1";

export interface SaveData {
  version: 1;
  savedAt: string;
  campaign: CampaignData;
  missions: MissionState[];
  settings?: Settings;
}

export interface Settings {
  quality: "low" | "high";
  rain: boolean;
  sensitivity: number;
  invertY: boolean;
}

export const DEFAULT_SETTINGS: Settings = { quality: "high", rain: true, sensitivity: 1, invertY: false };

export function readSave(): SaveData | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as SaveData;
    return data.version === 1 ? data : null;
  } catch {
    return null;
  }
}

export function writeSave(data: Omit<SaveData, "version" | "savedAt">): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ version: 1, savedAt: new Date().toISOString(), ...data }));
  } catch (e) {
    console.warn("[save] could not write save", e);
  }
}

export function clearSave(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* storage unavailable: nothing to clear */
  }
}

const SETTINGS_KEY = "neon-tokyo.settings.v1";
export function readSettings(): Settings {
  try {
    return { ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? "{}") };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}
export function writeSettings(s: Settings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
  } catch {
    /* storage unavailable: settings last for this session only */
  }
}
