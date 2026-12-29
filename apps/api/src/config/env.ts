import crypto from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { AiMode } from "@copilot/shared";
import dotenv from "dotenv";
import { z } from "zod";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../../../../.env") });
dotenv.config();

const envSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  HOST: z.string().min(1).default("127.0.0.1"),
  AI_PROVIDER: z
    .enum(["auto", "gemini", "openai", "mock"])
    .optional()
    .default("auto"),
  GEMINI_API_KEY: z.string().optional().default(""),
  GEMINI_TRANSCRIPTION_MODEL: z.string().default("gemini-transcribe-live-1"),
  GEMINI_TRANSLATION_MODEL: z.string().default("gemini-3.5-flash-lite"),
  OPENAI_API_KEY: z.string().optional().default(""),
  OPENAI_TRANSCRIPTION_MODEL: z.string().default("gpt-4o-mini-transcribe"),
  OPENAI_TRANSLATION_MODEL: z.string().default("gpt-4o-mini"),
  MOCK_MODE: z.string().optional().default("false"),
  SESSION_SECRET: z.string().optional().default(""),
  CORS_ORIGIN: z
    .string()
    .optional()
    .default("http://localhost:3000,http://127.0.0.1:3000"),
});

const parsed = envSchema.parse(process.env);
const geminiApiKey = parsed.GEMINI_API_KEY.trim();
const openAiApiKey = parsed.OPENAI_API_KEY.trim();

function resolveMode(): AiMode {
  if (parsed.MOCK_MODE.toLowerCase() === "true" || parsed.AI_PROVIDER === "mock") {
    return "mock";
  }
  if (parsed.AI_PROVIDER === "gemini") {
    return geminiApiKey.length > 0 ? "gemini" : "mock";
  }
  if (parsed.AI_PROVIDER === "openai") {
    return openAiApiKey.length > 0 ? "openai" : "mock";
  }
  if (geminiApiKey.length > 0) return "gemini";
  if (openAiApiKey.length > 0) return "openai";
  return "mock";
}

const mode = resolveMode();

if (parsed.AI_PROVIDER === "gemini" && geminiApiKey.length === 0) {
  console.warn(
    "[api] AI_PROVIDER=gemini but GEMINI_API_KEY is empty. Falling back to mock mode.",
  );
}
if (parsed.AI_PROVIDER === "openai" && openAiApiKey.length === 0) {
  console.warn(
    "[api] AI_PROVIDER=openai but OPENAI_API_KEY is empty. Falling back to mock mode.",
  );
}

let sessionSecret = parsed.SESSION_SECRET.trim();
if (sessionSecret.length < 16) {
  sessionSecret = crypto.randomBytes(32).toString("hex");
  console.warn(
    "[api] SESSION_SECRET not set or shorter than 16 chars. Using an ephemeral runtime secret.",
  );
}

export const env = {
  port: parsed.PORT,
  host: parsed.HOST,
  mode,
  geminiApiKey,
  geminiTranscriptionModel: parsed.GEMINI_TRANSCRIPTION_MODEL,
  geminiTranslationModel: parsed.GEMINI_TRANSLATION_MODEL,
  openAiApiKey,
  transcriptionModel: parsed.OPENAI_TRANSCRIPTION_MODEL,
  translationModel: parsed.OPENAI_TRANSLATION_MODEL,
  sessionSecret,
  corsOrigins: parsed.CORS_ORIGIN.split(",")
    .map((item) => item.trim())
    .filter(Boolean),
};
