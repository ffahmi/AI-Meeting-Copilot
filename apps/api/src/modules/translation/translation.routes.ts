import type { FastifyInstance } from "fastify";
import {
  ERROR_CODES,
  translateRequestSchema,
  type TranslateResponse,
} from "@copilot/shared";
import { verifySessionToken } from "../../services/session.service.js";
import { translateOutboundText } from "../../services/translation.service.js";

export async function registerTranslationRoutes(app: FastifyInstance): Promise<void> {
  app.post("/api/v1/translate", async (request, reply) => {
    const authHeader = request.headers.authorization;
    const token = authHeader?.startsWith("Bearer ")
      ? authHeader.slice("Bearer ".length).trim()
      : undefined;

    if (!verifySessionToken(token)) {
      return reply.status(401).send({
        code: ERROR_CODES.UNAUTHORIZED,
        message: "Missing or expired session token.",
      });
    }

    const parsed = translateRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0]?.message ?? "Invalid translation request.";
      return reply.status(400).send({
        code: ERROR_CODES.INVALID_REQUEST,
        message: firstIssue,
      });
    }

    try {
      const result = await translateOutboundText(
        parsed.data.text,
        parsed.data.tone,
        parsed.data.sourceLang,
        parsed.data.targetLang,
      );
      const body: TranslateResponse = {
        original: parsed.data.text,
        translated: result.translated,
        tone: parsed.data.tone,
        sourceLang: parsed.data.sourceLang,
        targetLang: parsed.data.targetLang,
        mode: result.mode,
      };
      return body;
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Translation provider error.";
      request.log.error({ err }, "Outbound translation failed");
      return reply.status(502).send({
        code: ERROR_CODES.PROVIDER_ERROR,
        message,
      });
    }
  });
}
