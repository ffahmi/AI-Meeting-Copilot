import type { AiMode, LanguageCode, SessionStatus } from "@copilot/shared";

export type OffscreenCommand =
  | {
      type: "offscreen.start";
      streamId: string;
      tabId: number;
      wsUrl: string;
      apiBaseUrl: string;
      token: string;
      mode: AiMode;
      sourceLang: LanguageCode;
      targetLang: LanguageCode;
    }
  | { type: "offscreen.pause" }
  | { type: "offscreen.resume" }
  | { type: "offscreen.stop" }
  | { type: "offscreen.getState" };

export type BackgroundCommand =
  | {
      type: "session.start";
      streamId: string;
      tabId: number;
      wsUrl: string;
      apiBaseUrl: string;
      token: string;
      mode: AiMode;
      sourceLang: LanguageCode;
      targetLang: LanguageCode;
    }
  | { type: "session.pause" }
  | { type: "session.resume" }
  | { type: "session.stop" }
  | { type: "session.getState" };

export type ExtensionEventMessage =
  | {
      type: "copilot.status";
      status: SessionStatus;
      mode?: AiMode;
      tabId?: number | null;
      startedAt?: number | null;
      reconnectAttempt?: number;
      errorMessage?: string | null;
    }
  | {
      type: "copilot.partial";
      segmentId: string;
      text: string;
      timestamp: string;
    }
  | {
      type: "copilot.transcriptCompleted";
      segmentId: string;
      text: string;
      timestamp: string;
    }
  | {
      type: "copilot.translationCompleted";
      segmentId: string;
      original: string;
      translated: string;
      timestamp: string;
      mode: AiMode;
    }
  | {
      type: "copilot.translationFailed";
      segmentId: string;
      message: string;
    };
