import crypto from "node:crypto";
import type { FastifyInstance } from "fastify";
import type { WebSocket } from "ws";
import {
  ERROR_CODES,
  clientWsEventSchema,
  languageCodeSchema,
  type ServerWsEvent,
} from "@copilot/shared";
import { env } from "../config/env.js";
import { verifySessionToken } from "../services/session.service.js";
import { OpenAIRealtimeSession } from "../services/openai-realtime.service.js";
import { GeminiRealtimeSession } from "../services/gemini-realtime.service.js";
import { translateSegment } from "../services/translation.service.js";

interface RealtimeSessionAdapter {
  connect: () => Promise<void>;
  appendAudio: (base64Pcm16: string) => void;
  commitAudio: () => void;
  close: () => void;
}

const MOCK_MEETING_SEGMENTS: Array<{ original: string; translated: string }> = [
  {
    original: "Thanks for joining today. Let us walk through the updated onboarding screen first.",
    translated: "Terima kasih sudah bergabung hari ini. Mari kita bahas layar onboarding terbaru dulu.",
  },
  {
    original: "The client liked the overall direction, but they asked if we can simplify the pricing copy.",
    translated: "Klien menyukai arah desainnya, tetapi mereka bertanya apakah teks harga bisa disederhanakan.",
  },
  {
    original: "Could you push the staging build before Friday afternoon so their team can test it?",
    translated: "Bisakah kamu push build staging sebelum Jumat sore supaya tim mereka bisa mengujinya?",
  },
  {
    original: "Also, please flag any open API dependencies in the sprint board after this call.",
    translated: "Selain itu, tolong tandai dependensi API yang masih terbuka di sprint board setelah panggilan ini.",
  },
];

function sendEvent(socket: WebSocket, event: ServerWsEvent): void {
  if (socket.readyState === socket.OPEN) {
    socket.send(JSON.stringify(event));
  }
}

export async function registerTranscriptionGateway(app: FastifyInstance): Promise<void> {
  app.get("/ws/transcribe", { websocket: true }, async (socket, request) => {
    const query = request.query as {
      token?: string;
      sourceLang?: string;
      targetLang?: string;
    };
    const session = verifySessionToken(query.token);
    const sourceLangResult = languageCodeSchema.safeParse(query.sourceLang);
    const targetLangResult = languageCodeSchema.safeParse(query.targetLang);
    const sourceLang = sourceLangResult.success ? sourceLangResult.data : "en";
    const targetLang = targetLangResult.success ? targetLangResult.data : "id";

    if (!session) {
      sendEvent(socket, {
        type: "error",
        code: ERROR_CODES.UNAUTHORIZED,
        message: "Invalid or expired session token. Reconnect to start listening.",
      });
      socket.close(4001, "Unauthorized");
      return;
    }

    const sessionId = session.sid;
    let paused = false;
    let closed = false;
    let lastSequence = -1;
    const translatedSegments = new Set<string>();
    let realtime: RealtimeSessionAdapter | null = null;
    let mockTimer: NodeJS.Timeout | null = null;
    let mockIndex = 0;
    let mockWordIndex = 0;
    let mockSegmentId = crypto.randomUUID();

    const clearMockTimer = () => {
      if (mockTimer) {
        clearInterval(mockTimer);
        mockTimer = null;
      }
    };

    const cleanup = () => {
      closed = true;
      clearMockTimer();
      realtime?.close();
      realtime = null;
    };

    const handleCompletedSegment = async (segmentId: string, text: string) => {
      if (closed || translatedSegments.has(segmentId)) return;
      translatedSegments.add(segmentId);
      const timestamp = new Date().toISOString();

      sendEvent(socket, {
        type: "transcript.completed",
        text,
        segmentId,
        timestamp,
      });

      try {
        const result = await translateSegment(text, sourceLang, targetLang);
        if (closed) return;
        sendEvent(socket, {
          type: "translation.completed",
          original: text,
          translated: result.translated,
          segmentId,
          timestamp,
          mode: result.mode,
        });
      } catch (err) {
        if (closed) return;
        const message =
          err instanceof Error ? err.message : "Failed to translate segment.";
        sendEvent(socket, {
          type: "translation.failed",
          segmentId,
          message,
        });
      }
    };

    if (env.mode === "openai" || env.mode === "gemini") {
      const callbacks = {
        onPartial: (segmentId: string, text: string) => {
          if (closed || paused) return;
          sendEvent(socket, {
            type: "transcript.partial",
            text,
            segmentId,
            timestamp: new Date().toISOString(),
          });
        },
        onCompleted: (segmentId: string, text: string) => {
          void handleCompletedSegment(segmentId, text);
        },
        onError: (message: string) => {
          sendEvent(socket, {
            type: "error",
            code: ERROR_CODES.PROVIDER_ERROR,
            message,
          });
        },
        onClose: () => {
          if (!closed) {
            sendEvent(socket, {
              type: "error",
              code: ERROR_CODES.UPSTREAM_CLOSED,
              message: "Transcription stream closed unexpectedly.",
            });
            socket.close(1011, "Upstream closed");
          }
        },
      };

      realtime =
        env.mode === "gemini"
          ? new GeminiRealtimeSession(callbacks, sourceLang)
          : new OpenAIRealtimeSession(callbacks, sourceLang);

      try {
        await realtime.connect();
      } catch (err) {
        const providerName = env.mode === "gemini" ? "Gemini Live" : "OpenAI Realtime";
        const message =
          err instanceof Error
            ? err.message
            : `Could not connect to ${providerName} transcription.`;
        sendEvent(socket, {
          type: "error",
          code: ERROR_CODES.PROVIDER_ERROR,
          message,
        });
        cleanup();
        socket.close(1011, "Upstream connection failed");
        return;
      }
    } else {
      const emitMockTick = () => {
        if (closed || paused) return;
        const current = MOCK_MEETING_SEGMENTS[mockIndex % MOCK_MEETING_SEGMENTS.length];
        if (!current) return;
        const words = current.original.split(" ");
        mockWordIndex += 3;

        if (mockWordIndex < words.length) {
          sendEvent(socket, {
            type: "transcript.partial",
            text: words.slice(0, mockWordIndex).join(" "),
            segmentId: mockSegmentId,
            timestamp: new Date().toISOString(),
          });
          return;
        }

        const completedId = mockSegmentId;
        const timestamp = new Date().toISOString();
        translatedSegments.add(completedId);
        sendEvent(socket, {
          type: "transcript.completed",
          text: current.original,
          segmentId: completedId,
          timestamp,
        });
        sendEvent(socket, {
          type: "translation.completed",
          original: current.original,
          translated: current.translated,
          segmentId: completedId,
          timestamp,
          mode: "mock",
        });

        mockIndex += 1;
        mockWordIndex = 0;
        mockSegmentId = crypto.randomUUID();
      };

      mockTimer = setInterval(emitMockTick, 1200);
    }

    sendEvent(socket, {
      type: "session.ready",
      sessionId,
      mode: env.mode,
    });

    socket.on("message", (raw) => {
      let json: unknown;
      try {
        json = JSON.parse(raw.toString());
      } catch {
        sendEvent(socket, {
          type: "error",
          code: ERROR_CODES.INVALID_REQUEST,
          message: "Malformed JSON message.",
        });
        return;
      }

      const parsed = clientWsEventSchema.safeParse(json);
      if (!parsed.success) {
        sendEvent(socket, {
          type: "error",
          code: ERROR_CODES.INVALID_REQUEST,
          message: "Invalid WebSocket event payload.",
        });
        return;
      }

      const event = parsed.data;
      switch (event.type) {
        case "audio.chunk":
          if (paused) return;
          if (event.sequence <= lastSequence) return;
          lastSequence = event.sequence;
          realtime?.appendAudio(event.audio);
          break;
        case "audio.pause":
          paused = true;
          break;
        case "audio.resume":
          paused = false;
          break;
        case "audio.stop":
          realtime?.commitAudio();
          cleanup();
          socket.close(1000, "Stopped by client");
          break;
        case "ping":
          sendEvent(socket, { type: "pong" });
          break;
      }
    });

    socket.on("close", cleanup);
    socket.on("error", cleanup);
  });
}
