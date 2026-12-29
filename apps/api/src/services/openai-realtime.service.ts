import WebSocket from "ws";
import { LANGUAGE_META, type LanguageCode } from "@copilot/shared";
import { env } from "../config/env.js";

export interface RealtimeTranscriptionCallbacks {
  onPartial: (segmentId: string, text: string) => void;
  onCompleted: (segmentId: string, text: string) => void;
  onError: (message: string) => void;
  onClose: (code: number, reason: string) => void;
}

interface OpenAIRealtimeEvent {
  type?: string;
  item_id?: string;
  delta?: string;
  transcript?: string;
  error?: {
    message?: string;
    code?: string;
  };
}

export class OpenAIRealtimeSession {
  private socket: WebSocket | null = null;
  private partialBuffers = new Map<string, string>();
  private closedByClient = false;

  constructor(
    private readonly callbacks: RealtimeTranscriptionCallbacks,
    private readonly sourceLang: LanguageCode = "en",
  ) {}

  async connect(): Promise<void> {
    return new Promise((resolve, reject) => {
      const url = "wss://api.openai.com/v1/realtime?intent=transcription";
      const ws = new WebSocket(url, {
        headers: {
          Authorization: `Bearer ${env.openAiApiKey}`,
          "OpenAI-Beta": "realtime=v1",
        },
      });

      this.socket = ws;
      let settled = false;

      ws.once("open", () => {
        ws.send(
          JSON.stringify({
            type: "transcription_session.update",
            session: {
              input_audio_format: "pcm16",
              input_audio_transcription: {
                model: env.transcriptionModel,
                language: LANGUAGE_META[this.sourceLang].whisperCode,
              },
              turn_detection: {
                type: "server_vad",
                threshold: 0.5,
                prefix_padding_ms: 300,
                silence_duration_ms: 500,
              },
            },
          }),
        );
        settled = true;
        resolve();
      });

      ws.on("message", (raw) => {
        this.handleMessage(raw.toString());
      });

      ws.on("error", (err) => {
        if (!settled) {
          settled = true;
          reject(err);
          return;
        }
        this.callbacks.onError(err.message || "Realtime transcription error.");
      });

      ws.on("close", (code, reason) => {
        this.partialBuffers.clear();
        if (!this.closedByClient) {
          this.callbacks.onClose(code, reason.toString());
        }
      });
    });
  }

  private handleMessage(raw: string): void {
    let event: OpenAIRealtimeEvent;
    try {
      event = JSON.parse(raw) as OpenAIRealtimeEvent;
    } catch {
      return;
    }

    if (event.type === "conversation.item.input_audio_transcription.delta") {
      const segmentId = event.item_id ?? "current";
      const delta = event.delta ?? "";
      if (!delta) return;
      const nextText = (this.partialBuffers.get(segmentId) ?? "") + delta;
      this.partialBuffers.set(segmentId, nextText);
      this.callbacks.onPartial(segmentId, nextText.trimStart());
      return;
    }

    if (event.type === "conversation.item.input_audio_transcription.completed") {
      const segmentId = event.item_id ?? `seg-${Date.now()}`;
      const transcript = (
        event.transcript ?? this.partialBuffers.get(segmentId) ?? ""
      ).trim();
      this.partialBuffers.delete(segmentId);
      if (transcript.length > 0) {
        this.callbacks.onCompleted(segmentId, transcript);
      }
      return;
    }

    if (event.type === "error") {
      const message = event.error?.message || "Transcription provider error.";
      this.callbacks.onError(message);
    }
  }

  appendAudio(base64Pcm16: string): void {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) return;
    this.socket.send(
      JSON.stringify({
        type: "input_audio_buffer.append",
        audio: base64Pcm16,
      }),
    );
  }

  commitAudio(): void {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) return;
    this.socket.send(
      JSON.stringify({
        type: "input_audio_buffer.commit",
      }),
    );
  }

  close(): void {
    this.closedByClient = true;
    this.partialBuffers.clear();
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
