import { create } from "zustand";
import type {
  AiMode,
  LanguageCode,
  SessionStatus,
  ThemePreference,
  TranscriptFontSize,
  TranscriptSegment,
  TranslationTone,
} from "@copilot/shared";
import {
  DEFAULT_SETTINGS,
  loadSettings,
  saveSettings,
  type CopilotSettings,
} from "@/services/storage.service";

export type ActiveTab = "translate" | "express";

interface MeetingStoreState {
  activeTab: ActiveTab;
  status: SessionStatus;
  backendMode: AiMode | "unknown";
  backendReachable: boolean | null;
  startedAt: number | null;
  reconnectAttempt: number;
  errorMessage: string | null;
  segments: TranscriptSegment[];
  partialText: string;
  partialSegmentId: string | null;
  settingsOpen: boolean;
  settings: CopilotSettings;

  setActiveTab: (tab: ActiveTab) => void;
  setStatus: (payload: {
    status: SessionStatus;
    mode?: AiMode;
    startedAt?: number | null;
    reconnectAttempt?: number;
    errorMessage?: string | null;
  }) => void;
  setBackendHealth: (reachable: boolean, mode?: AiMode) => void;
  setPartial: (segmentId: string, text: string) => void;
  upsertCompletedTranscript: (segmentId: string, text: string, timestamp: string) => void;
  applyTranslation: (
    segmentId: string,
    original: string,
    translated: string,
    timestamp: string,
    mode: AiMode,
  ) => void;
  markTranslationFailed: (segmentId: string, message: string) => void;
  clearTranscript: () => void;
  setSettingsOpen: (open: boolean) => void;
  hydrateSettings: () => Promise<void>;
  updateTheme: (theme: ThemePreference) => void;
  updateFontSize: (fontSize: TranscriptFontSize) => void;
  updateDefaultTone: (defaultTone: TranslationTone) => void;
  updateLanguages: (sourceLang: LanguageCode, targetLang: LanguageCode) => void;
  swapLanguages: () => void;
  updateEndpoints: (apiBaseUrl: string, wsBaseUrl: string) => void;
}

export const useMeetingStore = create<MeetingStoreState>((set, get) => ({
  activeTab: "translate",
  status: "idle",
  backendMode: "unknown",
  backendReachable: null,
  startedAt: null,
  reconnectAttempt: 0,
  errorMessage: null,
  segments: [],
  partialText: "",
  partialSegmentId: null,
  settingsOpen: false,
  settings: DEFAULT_SETTINGS,

  setActiveTab: (activeTab) => set({ activeTab }),

  setStatus: ({ status, mode, startedAt, reconnectAttempt, errorMessage }) =>
    set((prev) => ({
      status,
      backendMode: mode ?? prev.backendMode,
      startedAt: startedAt !== undefined ? startedAt : prev.startedAt,
      reconnectAttempt:
        reconnectAttempt !== undefined ? reconnectAttempt : prev.reconnectAttempt,
      errorMessage: errorMessage !== undefined ? errorMessage : null,
      partialText: status === "idle" || status === "error" ? "" : prev.partialText,
      partialSegmentId:
        status === "idle" || status === "error" ? null : prev.partialSegmentId,
    })),

  setBackendHealth: (reachable, mode) =>
    set((prev) => ({
      backendReachable: reachable,
      backendMode: mode ?? prev.backendMode,
    })),

  setPartial: (segmentId, text) =>
    set({
      partialSegmentId: segmentId,
      partialText: text,
    }),

  upsertCompletedTranscript: (segmentId, text, timestamp) =>
    set((prev) => {
      const exists = prev.segments.some((seg) => seg.id === segmentId);
      const nextSegments = exists
        ? prev.segments.map((seg) =>
            seg.id === segmentId ? { ...seg, original: text, timestamp } : seg,
          )
        : [
            ...prev.segments,
            {
              id: segmentId,
              original: text,
              translated: null,
              timestamp,
              isTranslating: true,
              mode:
                prev.backendMode === "unknown" ? "mock" : prev.backendMode,
              sourceLang: prev.settings.sourceLang,
              targetLang: prev.settings.targetLang,
            },
          ];

      return {
        segments: nextSegments,
        partialSegmentId:
          prev.partialSegmentId === segmentId ? null : prev.partialSegmentId,
        partialText: prev.partialSegmentId === segmentId ? "" : prev.partialText,
      };
    }),

  applyTranslation: (segmentId, original, translated, timestamp, mode) =>
    set((prev) => {
      const exists = prev.segments.some((seg) => seg.id === segmentId);
      const nextSegments = exists
        ? prev.segments.map((seg) =>
            seg.id === segmentId
              ? {
                  ...seg,
                  original,
                  translated,
                  timestamp,
                  isTranslating: false,
                  mode,
                  sourceLang: seg.sourceLang ?? prev.settings.sourceLang,
                  targetLang: seg.targetLang ?? prev.settings.targetLang,
                }
              : seg,
          )
        : [
            ...prev.segments,
            {
              id: segmentId,
              original,
              translated,
              timestamp,
              isTranslating: false,
              mode,
              sourceLang: prev.settings.sourceLang,
              targetLang: prev.settings.targetLang,
            },
          ];
      return {
        segments: nextSegments,
        backendMode: mode,
      };
    }),

  markTranslationFailed: (segmentId, message) =>
    set((prev) => ({
      segments: prev.segments.map((seg) =>
        seg.id === segmentId
          ? {
              ...seg,
              isTranslating: false,
              translationError: message,
            }
          : seg,
      ),
    })),

  clearTranscript: () =>
    set({
      segments: [],
      partialText: "",
      partialSegmentId: null,
    }),

  setSettingsOpen: (settingsOpen) => set({ settingsOpen }),

  hydrateSettings: async () => {
    const loaded = await loadSettings();
    set({ settings: loaded });
  },

  updateTheme: (theme) => {
    const next = { ...get().settings, theme };
    set({ settings: next });
    void saveSettings(next);
  },

  updateFontSize: (fontSize) => {
    const next = { ...get().settings, fontSize };
    set({ settings: next });
    void saveSettings(next);
  },

  updateDefaultTone: (defaultTone) => {
    const next = { ...get().settings, defaultTone };
    set({ settings: next });
    void saveSettings(next);
  },

  updateLanguages: (sourceLang, targetLang) => {
    const next = { ...get().settings, sourceLang, targetLang };
    set({ settings: next });
    void saveSettings(next);
  },

  swapLanguages: () => {
    const current = get().settings;
    const next = {
      ...current,
      sourceLang: current.targetLang,
      targetLang: current.sourceLang,
    };
    set({ settings: next });
    void saveSettings(next);
  },

  updateEndpoints: (apiBaseUrl, wsBaseUrl) => {
    const next = {
      ...get().settings,
      apiBaseUrl: apiBaseUrl.trim() || DEFAULT_SETTINGS.apiBaseUrl,
      wsBaseUrl: wsBaseUrl.trim() || DEFAULT_SETTINGS.wsBaseUrl,
    };
    set({ settings: next });
    void saveSettings(next);
  },
}));
