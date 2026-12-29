import {
  healthResponseSchema,
  sessionResponseSchema,
  translateResponseSchema,
  type AiMode,
  type HealthResponse,
  type LanguageCode,
  type SessionResponse,
  type TranslateResponse,
  type TranslationTone,
} from "@copilot/shared";

let cachedSession: { token: string; expiresAtMs: number; mode: AiMode; apiBaseUrl: string } | null =
  null;

function normalizeBaseUrl(url: string): string {
  return url.trim().replace(/\/+$/, "");
}

export async function fetchHealth(apiBaseUrl: string): Promise<HealthResponse> {
  const base = normalizeBaseUrl(apiBaseUrl);
  const res = await fetch(`${base}/api/v1/health`, { method: "GET" });
  if (!res.ok) {
    throw new Error(`Health check failed (${res.status}).`);
  }
  const data: unknown = await res.json();
  return healthResponseSchema.parse(data);
}

export async function getOrCreateSession(
  apiBaseUrl: string,
  forceRefresh = false,
): Promise<SessionResponse> {
  const base = normalizeBaseUrl(apiBaseUrl);
  if (
    !forceRefresh &&
    cachedSession &&
    cachedSession.apiBaseUrl === base &&
    Date.now() < cachedSession.expiresAtMs - 60_000
  ) {
    return {
      token: cachedSession.token,
      expiresAt: new Date(cachedSession.expiresAtMs).toISOString(),
      mode: cachedSession.mode,
    };
  }

  const res = await fetch(`${base}/api/v1/auth/session`, {
    method: "POST",
  });

  if (!res.ok) {
    throw new Error(`Could not create session (${res.status}).`);
  }

  const parsed = sessionResponseSchema.parse(await res.json());
  cachedSession = {
    token: parsed.token,
    expiresAtMs: Date.parse(parsed.expiresAt),
    mode: parsed.mode,
    apiBaseUrl: base,
  };
  return parsed;
}

export async function translateOutboundText(
  apiBaseUrl: string,
  text: string,
  tone: TranslationTone,
  sourceLang: LanguageCode = "id",
  targetLang: LanguageCode = "en",
): Promise<TranslateResponse> {
  const base = normalizeBaseUrl(apiBaseUrl);
  const session = await getOrCreateSession(base);

  const send = async (token: string) =>
    fetch(`${base}/api/v1/translate`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ text, tone, sourceLang, targetLang }),
    });

  let res = await send(session.token);

  if (res.status === 401) {
    const refreshed = await getOrCreateSession(base, true);
    res = await send(refreshed.token);
  }

  const body = (await res.json().catch(() => ({}))) as { message?: string };
  if (!res.ok) {
    throw new Error(body.message || `Translation failed (${res.status}).`);
  }

  return translateResponseSchema.parse(body);
}
