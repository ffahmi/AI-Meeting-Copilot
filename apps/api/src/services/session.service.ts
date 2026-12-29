import crypto from "node:crypto";
import { env } from "../config/env.js";

const TOKEN_TTL_MS = 4 * 60 * 60 * 1000;

interface SessionPayload {
  sid: string;
  exp: number;
}

function sign(encodedPayload: string): string {
  return crypto
    .createHmac("sha256", env.sessionSecret)
    .update(encodedPayload)
    .digest("base64url");
}

export function createSessionToken(): {
  token: string;
  sessionId: string;
  expiresAt: string;
} {
  const sessionId = crypto.randomUUID();
  const expiresAtMs = Date.now() + TOKEN_TTL_MS;
  const payload: SessionPayload = { sid: sessionId, exp: expiresAtMs };
  const encodedPayload = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url",
  );
  const signature = sign(encodedPayload);

  return {
    token: `${encodedPayload}.${signature}`,
    sessionId,
    expiresAt: new Date(expiresAtMs).toISOString(),
  };
}

export function verifySessionToken(token: string | undefined): SessionPayload | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;

  const [encodedPayload, receivedSig] = parts;
  if (!encodedPayload || !receivedSig) return null;

  const expectedSig = sign(encodedPayload);
  const receivedBuf = Buffer.from(receivedSig, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");

  if (receivedBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(receivedBuf, expectedBuf)) return null;

  try {
    const decoded = JSON.parse(
      Buffer.from(encodedPayload, "base64url").toString("utf8"),
    ) as SessionPayload;
    if (
      typeof decoded.sid !== "string" ||
      typeof decoded.exp !== "number" ||
      Date.now() > decoded.exp
    ) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}
