import crypto from "node:crypto";
import WebSocket from "ws";
import {
  AUDIO_SAMPLE_RATE,
  LANGUAGE_META,
  type LanguageCode,
} from "@copilot/shared";
import { env } from "../config/env.js";
import type { RealtimeTranscriptionCallbacks } from "./openai-realtime.service.js";

const GEMINI_TARGET_SAMPLE_RATE = 16000;
const MAX_RESUME_ATTEMPTS = 3;

interface GeminiLiveServerMessage {
  setupComplete?: Record<string, unknown>;
  sessionResumptionUpdate?: {
    newHandle?: string;
    resumable?: boolean;
  };
  goAway?: {
    timeLeft?: string;
  };
  serverContent?: {
    turnComplete?: boolean;
    generationComplete?: boolean;
    inputTranscription?: {
      text?: string;
    };
    interimInputTranscription?: {
      text?: string;
    };
    modelTurn?: {
      parts?: Array<{
        text?: string;
      }>;
    };
  };
  error?: {
    message?: string;
    code?: number | string;
  };
}

function downsamplePcm16(
  base64Pcm16: string,
  fromRate: number,
  toRate: number,
): string {
  if (fromRate === toRate) return base64Pcm16;

  const inputBuffer = Buffer.from(base64Pcm16, "base64");
  const sampleCount = Math.floor(inputBuffer.length / 2);
  if (sampleCount === 0) return "";

  const ratio = fromRate / toRate;
  const outCount = Math.max(1, Math.floor(sampleCount / ratio));
  const outputBuffer = Buffer.allocUnsafe(outCount * 2);

  for (let i = 0; i < outCount; i += 1) {
    const srcPos = i * ratio;
    const idx = Math.min(sampleCount - 1, Math.floor(srcPos));
    const nextIdx = Math.min(sampleCount - 1, idx + 1);
    const frac = srcPos - idx;
    const s0 = inputBuffer.readInt16LE(idx * 2);
    const s1 = inputBuffer.readInt16LE(nextIdx * 2);
    const sample = Math.max(
      -32768,
      Math.min(32767, Math.round(s0 + (s1 - s0) * frac)),
    );
    outputBuffer.writeInt16LE(sample, i * 2);
  }

  return outputBuffer.toString("base64");
}

function mergeTranscriptText(current: string, incoming: string): string {
  if (!incoming) return current;
  if (!current) return incoming.trimStart();
  if (incoming.startsWith(current)) return incoming;
  return `${current}${incoming}`;
}

export class GeminiRealtimeSession {
  private socket: WebSocket | null = null;
  private closedByClient = false;
  private rotating = false;
  private currentSegmentId = crypto.randomUUID();
  private currentBuffer = "";
  private flushTimer: NodeJS.Timeout | null = null;
  private resumeHandle: string | undefined;
  private resumeAttempts = 0;
  private reconnectTimer: NodeJS.Timeout | null = null;

  constructor(
    private readonly callbacks: RealtimeTranscriptionCallbacks,
    private readonly sourceLang: LanguageCode = "en",
  ) {}

  async connect(resumeHandle?: string): Promise<void> {
    if (resumeHandle) {
      this.resumeHandle = resumeHandle;
    }

    return new Promise((resolve, reject) => {
      const url =
        "wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent" +
        `?key=${encodeURIComponent(env.geminiApiKey)}`;

      const ws = new WebSocket(url);
      this.socket = ws;
      let settled = false;

      const setupTimeout = setTimeout(() => {
        if (!settled) {
          settled = true;
          ws.close();
          reject(new Error("Timed out waiting for Gemini Live setup acknowledgement."));
        }
      }, 10000);

      ws.once("open", () => {
        const modelPath = env.geminiTranscriptionModel.startsWith("models/")
          ? env.geminiTranscriptionModel
          : `models/${env.geminiTranscriptionModel}`;

        const sessionResumption = this.resumeHandle
          ? { handle: this.resumeHandle }
          : {};

        ws.send(
          JSON.stringify({
            setup: {
              model: modelPath,
              generationConfig: {
                responseModalities: ["TEXT"],
              },
              inputAudioTranscription: {
                languageCodes: [LANGUAGE_META[this.sourceLang].bcp47],
                mode: "VERBATIM",
              },
              // Sliding-window compression extends audio-only sessions past the default ~15 min cap.
              contextWindowCompression: {
                slidingWindow: {},
              },
              sessionResumption,
            },
          }),
        );
      });

      ws.on("message", (raw) => {
        let message: GeminiLiveServerMessage;
        try {
          message = JSON.parse(raw.toString()) as GeminiLiveServerMessage;
        } catch {
          return;
        }

        if (message.setupComplete && !settled) {
          settled = true;
          this.resumeAttempts = 0;
          clearTimeout(setupTimeout);
          resolve();
          return;
        }

        if (message.sessionResumptionUpdate) {
          const { newHandle, resumable } = message.sessionResumptionUpdate;
          if (newHandle && resumable !== false) {
            this.resumeHandle = newHandle;
          }
        }

        if (message.goAway) {
          void this.rotateSession();
          return;
        }

        if (message.error) {
          const errMessage = message.error.message || "Gemini Live transcription error.";
          if (!settled) {
            settled = true;
            clearTimeout(setupTimeout);
            reject(new Error(errMessage));
            return;
          }
          this.callbacks.onError(errMessage);
          return;
        }

        this.handleServerContent(message.serverContent);
      });

      ws.on("error", (err) => {
        if (!settled) {
          settled = true;
          clearTimeout(setupTimeout);
          reject(err);
          return;
        }
        if (!this.rotating && !this.closedByClient) {
          this.callbacks.onError(err.message || "Gemini Live connection error.");
        }
      });

      ws.on("close", (code, reason) => {
        clearTimeout(setupTimeout);
        this.clearFlushTimer();
        if (!settled) {
          settled = true;
          reject(
            new Error(
              reason.toString() || `Gemini Live closed before setup completed (${code}).`,
            ),
          );
          return;
        }
        if (this.closedByClient || this.rotating || this.socket !== ws) {
          return;
        }
        this.flushCurrentSegment();
        if (this.resumeHandle && this.resumeAttempts < MAX_RESUME_ATTEMPTS) {
          this.scheduleResume();
          return;
        }
        this.callbacks.onClose(code, reason.toString());
      });
    });
  }

  private async rotateSession(): Promise<void> {
    if (this.closedByClient || this.rotating) return;
    this.rotating = true;
    this.flushCurrentSegment();

    const oldSocket = this.socket;
    const handleToResume = this.resumeHandle;
    try {
      await this.connect(handleToResume);
      if (oldSocket && oldSocket !== this.socket) {
        oldSocket.close(1000, "Session rotated");
      }
    } catch {
      // Retry without handle if the old handle expired.
      this.resumeHandle = undefined;
      try {
        await this.connect();
        if (oldSocket && oldSocket !== this.socket) {
          oldSocket.close(1000, "Session rotated");
        }
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Could not rotate Gemini Live session.";
        this.callbacks.onError(message);
        this.callbacks.onClose(1011, message);
      }
    } finally {
      this.rotating = false;
    }
  }

  private scheduleResume(): void {
    this.resumeAttempts += 1;
    const delayMs = Math.min(500 * 2 ** (this.resumeAttempts - 1), 4000);
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
    }
    this.reconnectTimer = setTimeout(async () => {
      if (this.closedByClient) return;
      try {
        await this.connect(this.resumeHandle);
      } catch {
        if (this.resumeAttempts < MAX_RESUME_ATTEMPTS) {
          this.resumeHandle = undefined;
          this.scheduleResume();
          return;
        }
        this.callbacks.onClose(1011, "Failed to resume Gemini Live session.");
      }
    }, delayMs);
  }

  private clearFlushTimer(): void {
    if (this.flushTimer) {
      clearTimeout(this.flushTimer);
      this.flushTimer = null;
    }
  }

  private scheduleSilenceFlush(): void {
    this.clearFlushTimer();
    this.flushTimer = setTimeout(() => {
      this.flushCurrentSegment();
    }, 1500);
  }

  private flushCurrentSegment(): void {
    this.clearFlushTimer();
    const finalized = this.currentBuffer.trim();
    if (!finalized) return;
    const segmentId = this.currentSegmentId;
    this.currentBuffer = "";
    this.currentSegmentId = crypto.randomUUID();
    this.callbacks.onCompleted(segmentId, finalized);
  }

  private handleServerContent(
    content: GeminiLiveServerMessage["serverContent"],
  ): void {
    if (!content) return;

    const interim = content.interimInputTranscription?.text;
    if (interim) {
      const preview = mergeTranscriptText(this.currentBuffer, interim).trim();
      if (preview) {
        this.callbacks.onPartial(this.currentSegmentId, preview);
      }
      this.scheduleSilenceFlush();
    }

    const inputText = content.inputTranscription?.text;
    if (inputText) {
      this.currentBuffer = mergeTranscriptText(this.currentBuffer, inputText);
      const trimmed = this.currentBuffer.trim();
      if (trimmed) {
        this.callbacks.onPartial(this.currentSegmentId, trimmed);
      }
      this.scheduleSilenceFlush();
    }

    const turnParts = content.modelTurn?.parts ?? [];
    const modelText = turnParts.map((part) => part.text ?? "").join("");
    if (modelText) {
      this.currentBuffer = mergeTranscriptText(this.currentBuffer, modelText);
      const trimmed = this.currentBuffer.trim();
      if (trimmed) {
        this.callbacks.onPartial(this.currentSegmentId, trimmed);
      }
      this.scheduleSilenceFlush();
    }

    if (content.turnComplete || content.generationComplete) {
      this.flushCurrentSegment();
    }
  }

  appendAudio(base64Pcm16At24k: string): void {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) return;
    const pcm16k = downsamplePcm16(
      base64Pcm16At24k,
      AUDIO_SAMPLE_RATE,
      GEMINI_TARGET_SAMPLE_RATE,
    );
    if (!pcm16k) return;

    this.socket.send(
      JSON.stringify({
        realtimeInput: {
          mediaChunks: [
            {
              mimeType: `audio/pcm;rate=${GEMINI_TARGET_SAMPLE_RATE}`,
              data: pcm16k,
            },
          ],
        },
      }),
    );
  }

  commitAudio(): void {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) return;
    this.socket.send(
      JSON.stringify({
        realtimeInput: {
          audioStreamEnd: true,
        },
      }),
    );
    this.flushCurrentSegment();
  }

  close(): void {
    this.closedByClient = true;
    this.clearFlushTimer();
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.currentBuffer = "";
    this.resumeHandle = undefined;
    if (this.socket) {
      if (
        this.socket.readyState === WebSocket.OPEN ||
        this.socket.readyState === WebSocket.CONNECTING
      ) {
        this.socket.close();
      }
      this.socket = null;
    }
  }
}
