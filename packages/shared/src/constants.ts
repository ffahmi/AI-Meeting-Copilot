export const API_VERSION = "v1";

export const DEFAULT_API_BASE_URL = "http://127.0.0.1:3001";
export const DEFAULT_WS_BASE_URL = "ws://127.0.0.1:3001";

export const AUDIO_SAMPLE_RATE = 24000;
export const AUDIO_CHUNK_SAMPLES = 4800; // 200ms at 24kHz
export const MAX_AUDIO_CHUNK_BASE64_LENGTH = 65536;
export const MAX_OUTBOUND_TEXT_LENGTH = 1000;
export const MAX_RECONNECT_ATTEMPTS = 5;

export const LANGUAGE_OPTIONS = ["en", "id", "ja", "ko", "zh", "ar"] as const;
export type LanguageCode = (typeof LANGUAGE_OPTIONS)[number];

export interface LanguageMeta {
  code: LanguageCode;
  label: string;
  nativeLabel: string;
  bcp47: string;
  whisperCode: string;
  promptName: string;
  dir: "ltr" | "rtl";
}

export const LANGUAGE_META: Record<LanguageCode, LanguageMeta> = {
  en: {
    code: "en",
    label: "English",
    nativeLabel: "English",
    bcp47: "en-US",
    whisperCode: "en",
    promptName: "English",
    dir: "ltr",
  },
  id: {
    code: "id",
    label: "Indonesian",
    nativeLabel: "Bahasa Indonesia",
    bcp47: "id-ID",
    whisperCode: "id",
    promptName: "Indonesian",
    dir: "ltr",
  },
  ja: {
    code: "ja",
    label: "Japanese",
    nativeLabel: "日本語",
    bcp47: "ja-JP",
    whisperCode: "ja",
    promptName: "Japanese",
    dir: "ltr",
  },
  ko: {
    code: "ko",
    label: "Korean",
    nativeLabel: "한국어",
    bcp47: "ko-KR",
    whisperCode: "ko",
    promptName: "Korean",
    dir: "ltr",
  },
  zh: {
    code: "zh",
    label: "Mandarin",
    nativeLabel: "中文 (简体)",
    bcp47: "zh-CN",
    whisperCode: "zh",
    promptName: "Mandarin Chinese (Simplified)",
    dir: "ltr",
  },
  ar: {
    code: "ar",
    label: "Arabic",
    nativeLabel: "العربية",
    bcp47: "ar-SA",
    whisperCode: "ar",
    promptName: "Arabic (Modern Standard Arabic, natural spoken style)",
    dir: "rtl",
  },
};

export const TONE_OPTIONS = ["simple", "natural", "professional"] as const;
export type TranslationTone = (typeof TONE_OPTIONS)[number];

export const TONE_LABELS: Record<TranslationTone, string> = {
  simple: "Simple",
  natural: "Natural",
  professional: "Professional",
};

export const FONT_SIZE_OPTIONS = ["small", "medium", "large"] as const;
export type TranscriptFontSize = (typeof FONT_SIZE_OPTIONS)[number];

export const THEME_OPTIONS = ["system", "light", "dark"] as const;
export type ThemePreference = (typeof THEME_OPTIONS)[number];

export const SESSION_STATUSES = [
  "idle",
  "connecting",
  "listening",
  "paused",
  "reconnecting",
  "error",
] as const;
export type SessionStatus = (typeof SESSION_STATUSES)[number];

export const ERROR_CODES = {
  UNAUTHORIZED: "UNAUTHORIZED",
  INVALID_REQUEST: "INVALID_REQUEST",
  RATE_LIMITED: "RATE_LIMITED",
  AUDIO_TOO_LARGE: "AUDIO_TOO_LARGE",
  PROVIDER_ERROR: "PROVIDER_ERROR",
  UPSTREAM_CLOSED: "UPSTREAM_CLOSED",
  INTERNAL_ERROR: "INTERNAL_ERROR",
} as const;
export type ApiErrorCode = (typeof ERROR_CODES)[keyof typeof ERROR_CODES];
