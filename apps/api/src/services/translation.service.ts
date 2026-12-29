import {
  LANGUAGE_META,
  type AiMode,
  type LanguageCode,
  type TranslationTone,
} from "@copilot/shared";
import { env } from "../config/env.js";

const TONE_INSTRUCTIONS: Record<TranslationTone, string> = {
  simple:
    "Use short, plain, easy-to-pronounce everyday words and simple sentence structure.",
  natural:
    "Use relaxed, natural spoken phrasing suitable for remote team meetings and client calls.",
  professional:
    "Use polite, clear, concise business phrasing suitable for formal stakeholder discussions (e.g., polite keigo in Japanese, polite jondaetmal in Korean, formal business register in Mandarin and Arabic).",
};

function buildOutboundSystemPrompt(
  sourceLang: LanguageCode,
  targetLang: LanguageCode,
  tone: TranslationTone,
): string {
  const sourceName = LANGUAGE_META[sourceLang].promptName;
  const targetName = LANGUAGE_META[targetLang].promptName;

  return `You are a meeting communication assistant for remote workers.

Translate the user's ${sourceName} text into natural, grammatically correct ${targetName} that the user can read aloud.

Requirements:
- Preserve the original meaning.
- Use natural spoken ${targetName}.
- Avoid unnecessarily complex vocabulary unless appropriate for the selected tone.
- Adapt the tone based on user preference: ${tone}. ${TONE_INSTRUCTIONS[tone]}
- Do not add information, romanization, pinyin, furigana, or explanations.
- Return only the translated text in ${targetName}.`;
}

function buildInboundSystemPrompt(
  sourceLang: LanguageCode,
  targetLang: LanguageCode,
): string {
  const sourceName = LANGUAGE_META[sourceLang].promptName;
  const targetName = LANGUAGE_META[targetLang].promptName;

  return `You are a real-time meeting translator for remote workers.

Translate the spoken ${sourceName} meeting transcript segment into clear, natural ${targetName}.

Requirements:
- Preserve the original meaning and common technical terms used in international tech teams.
- Keep the ${targetName} phrasing concise and easy to scan quickly during a live call.
- Do not add commentary, romanization, pinyin, furigana, or extra explanations.
- Return only the ${targetName} translation.`;
}

interface OpenAIChatResponse {
  choices?: Array<{
    message?: {
      content?: string | null;
    };
  }>;
  error?: {
    message?: string;
  };
}

interface GeminiGenerateContentResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{
        text?: string;
        thought?: boolean;
      }>;
    };
  }>;
  error?: {
    code?: number;
    message?: string;
  };
}

const GEMINI_FALLBACK_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-3.8-flash",
  "gemini-3.6-flash",
];

async function callOpenAITranslation(
  systemPrompt: string,
  userContent: string,
): Promise<string> {
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.openAiApiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: env.translationModel,
      temperature: 0.2,
      max_tokens: 400,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userContent },
      ],
    }),
  });

  const data = (await response.json()) as OpenAIChatResponse;

  if (!response.ok) {
    throw new Error(data.error?.message || `OpenAI API error (${response.status})`);
  }

  const content = data.choices?.[0]?.message?.content?.trim();
  if (!content) {
    throw new Error("OpenAI returned an empty translation.");
  }

  return content;
}

async function callGeminiTranslation(
  systemPrompt: string,
  userContent: string,
): Promise<string> {
  const modelsToTry = Array.from(
    new Set([env.geminiTranslationModel, ...GEMINI_FALLBACK_MODELS]),
  );

  let lastError = "Gemini API request failed.";

  for (const modelName of modelsToTry) {
    const model = encodeURIComponent(modelName);
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": env.geminiApiKey,
      },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: systemPrompt }],
        },
        contents: [
          {
            role: "user",
            parts: [{ text: userContent }],
          },
        ],
        generationConfig: {
          maxOutputTokens: 400,
        },
      }),
    });

    const data = (await response.json()) as GeminiGenerateContentResponse;

    if (!response.ok) {
      lastError = data.error?.message || `Gemini API error (${response.status})`;
      if (response.status === 503 || response.status === 429 || response.status >= 500) {
        continue;
      }
      throw new Error(lastError);
    }

    const parts = data.candidates?.[0]?.content?.parts ?? [];
    const content = parts
      .filter((part) => !part.thought)
      .map((part) => part.text ?? "")
      .join("")
      .trim();

    if (!content) {
      lastError = "Gemini returned an empty translation.";
      continue;
    }

    return content;
  }

  throw new Error(lastError);
}

const MOCK_ID_TO_EN_PHRASES: Array<{
  match: RegExp;
  outputs: Record<TranslationTone, string>;
}> = [
  {
    match: /setuju|oke|sepakat/i,
    outputs: {
      simple: "I agree with that plan. I will start after this call.",
      natural: "Sounds good to me. I can get started right after this call.",
      professional: "I agree with this approach and will begin once our call wraps up.",
    },
  },
  {
    match: /ulang|pelan|jelaskan/i,
    outputs: {
      simple: "Sorry, could you say that again a bit slower?",
      natural: "Sorry, I missed that last part. Could you repeat it a bit more slowly?",
      professional: "Excuse me, could you clarify that last point a little more slowly?",
    },
  },
  {
    match: /waktu|tunda|besok|deadline/i,
    outputs: {
      simple: "I need a bit more time. Can I send it tomorrow morning?",
      natural: "Could I get a bit more time on this and share an update tomorrow morning?",
      professional: "Would it be possible to extend the deadline so I can deliver this tomorrow morning?",
    },
  },
];

function mockTranslateOutbound(
  text: string,
  tone: TranslationTone,
  sourceLang: LanguageCode,
  targetLang: LanguageCode,
): string {
  if (sourceLang === "id" && targetLang === "en") {
    for (const entry of MOCK_ID_TO_EN_PHRASES) {
      if (entry.match.test(text)) {
        return entry.outputs[tone];
      }
    }
  }
  const sourceLabel = LANGUAGE_META[sourceLang].label;
  const targetLabel = LANGUAGE_META[targetLang].label;
  return `[Mock ${tone} ${sourceLabel}->${targetLabel}] Set GEMINI_API_KEY or OPENAI_API_KEY in .env to translate: "${text}"`;
}

export async function translateOutboundText(
  text: string,
  tone: TranslationTone,
  sourceLang: LanguageCode = "id",
  targetLang: LanguageCode = "en",
): Promise<{ translated: string; mode: AiMode }> {
  if (sourceLang === targetLang) {
    return { translated: text, mode: env.mode };
  }

  if (env.mode === "mock") {
    return {
      translated: mockTranslateOutbound(text, tone, sourceLang, targetLang),
      mode: "mock",
    };
  }

  const prompt = buildOutboundSystemPrompt(sourceLang, targetLang, tone);
  const translated =
    env.mode === "gemini"
      ? await callGeminiTranslation(prompt, text)
      : await callOpenAITranslation(prompt, text);

  return { translated, mode: env.mode };
}

export async function translateSegment(
  text: string,
  sourceLang: LanguageCode = "en",
  targetLang: LanguageCode = "id",
): Promise<{ translated: string; mode: AiMode }> {
  if (sourceLang === targetLang) {
    return { translated: text, mode: env.mode };
  }

  if (env.mode === "mock") {
    return {
      translated: `[Mock ${LANGUAGE_META[targetLang].label}] ${text}`,
      mode: "mock",
    };
  }

  const prompt = buildInboundSystemPrompt(sourceLang, targetLang);
  const translated =
    env.mode === "gemini"
      ? await callGeminiTranslation(prompt, text)
      : await callOpenAITranslation(prompt, text);

  return { translated, mode: env.mode };
}
