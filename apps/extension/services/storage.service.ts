import {
  DEFAULT_API_BASE_URL,
  DEFAULT_WS_BASE_URL,
  type LanguageCode,
  type ThemePreference,
  type TranscriptFontSize,
  type TranslationTone,
} from "@copilot/shared";

export interface CopilotSettings {
  theme: ThemePreference;
  fontSize: TranscriptFontSize;
  defaultTone: TranslationTone;
  sourceLang: LanguageCode;
  targetLang: LanguageCode;
  apiBaseUrl: string;
  wsBaseUrl: string;
}

const STORAGE_KEY = "copilot.settings.v1";

export const DEFAULT_SETTINGS: CopilotSettings = {
  theme: "system",
  fontSize: "medium",
  defaultTone: "natural",
  sourceLang: "en",
  targetLang: "id",
  apiBaseUrl:
    (import.meta.env.VITE_API_BASE_URL as string | undefined) ||
    DEFAULT_API_BASE_URL,
  wsBaseUrl:
    (import.meta.env.VITE_WS_BASE_URL as string | undefined) ||
    DEFAULT_WS_BASE_URL,
};

function hasChromeStorage(): boolean {
  return (
    typeof chrome !== "undefined" &&
    Boolean(chrome.storage?.local?.get) &&
    Boolean(chrome.storage?.local?.set)
  );
}

export async function loadSettings(): Promise<CopilotSettings> {
  try {
    if (hasChromeStorage()) {
      const result = await chrome.storage.local.get(STORAGE_KEY);
      const saved = result[STORAGE_KEY] as Partial<CopilotSettings> | undefined;
      return { ...DEFAULT_SETTINGS, ...(saved ?? {}) };
    }
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<CopilotSettings>) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function saveSettings(settings: CopilotSettings): Promise<void> {
  try {
    if (hasChromeStorage()) {
      await chrome.storage.local.set({ [STORAGE_KEY]: settings });
      return;
    }
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota or private-mode errors safely.
  }
}
