import { z } from "zod";
import {
  LANGUAGE_OPTIONS,
  MAX_AUDIO_CHUNK_BASE64_LENGTH,
  MAX_OUTBOUND_TEXT_LENGTH,
  TONE_OPTIONS,
} from "./constants.js";

export const languageCodeSchema = z.enum(LANGUAGE_OPTIONS);

export const translateRequestSchema = z.object({
  text: z
    .string()
    .trim()
    .min(1, "Enter text to translate.")
    .max(
      MAX_OUTBOUND_TEXT_LENGTH,
      `Text must be ${MAX_OUTBOUND_TEXT_LENGTH} characters or fewer.`,
    ),
  tone: z.enum(TONE_OPTIONS).default("natural"),
  sourceLang: languageCodeSchema.default("id"),
  targetLang: languageCodeSchema.default("en"),
});

export type TranslateRequest = z.infer<typeof translateRequestSchema>;

export const aiModeSchema = z.enum(["openai", "gemini", "mock"]);
export type AiMode = z.infer<typeof aiModeSchema>;

export const translateResponseSchema = z.object({
  original: z.string(),
  translated: z.string(),
  tone: z.enum(TONE_OPTIONS),
  sourceLang: languageCodeSchema.optional(),
  targetLang: languageCodeSchema.optional(),
  mode: aiModeSchema,
});

export type TranslateResponse = z.infer<typeof translateResponseSchema>;

export const sessionResponseSchema = z.object({
  token: z.string(),
  expiresAt: z.string(),
  mode: aiModeSchema,
});

export type SessionResponse = z.infer<typeof sessionResponseSchema>;

export const healthResponseSchema = z.object({
  status: z.literal("ok"),
  mode: aiModeSchema,
  uptimeSeconds: z.number(),
  version: z.string(),
});

export type HealthResponse = z.infer<typeof healthResponseSchema>;

export const clientWsEventSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("audio.chunk"),
    audio: z.string().min(1).max(MAX_AUDIO_CHUNK_BASE64_LENGTH),
    sequence: z.number().int().nonnegative(),
  }),
  z.object({
    type: z.literal("audio.pause"),
  }),
  z.object({
    type: z.literal("audio.resume"),
  }),
  z.object({
    type: z.literal("audio.stop"),
  }),
  z.object({
    type: z.literal("ping"),
  }),
]);

export type ClientWsEvent = z.infer<typeof clientWsEventSchema>;

export type ServerWsEvent =
  | {
      type: "session.ready";
      sessionId: string;
      mode: AiMode;
    }
  | {
      type: "transcript.partial";
      text: string;
      segmentId: string;
      timestamp: string;
    }
  | {
      type: "transcript.completed";
      text: string;
      segmentId: string;
      timestamp: string;
    }
  | {
      type: "translation.completed";
      original: string;
      translated: string;
      segmentId: string;
      timestamp: string;
      mode: AiMode;
    }
  | {
      type: "translation.failed";
      segmentId: string;
      message: string;
    }
  | {
      type: "pong";
    }
  | {
      type: "error";
      code: string;
      message: string;
    };

export interface TranscriptSegment {
  id: string;
  original: string;
  translated: string | null;
  timestamp: string;
  isTranslating: boolean;
  mode: AiMode;
  sourceLang?: (typeof LANGUAGE_OPTIONS)[number];
  targetLang?: (typeof LANGUAGE_OPTIONS)[number];
  translationError?: string;
}

export interface ApiErrorBody {
  code: string;
  message: string;
}
