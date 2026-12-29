import type { FastifyInstance } from "fastify";
import type { SessionResponse } from "@copilot/shared";
import { env } from "../../config/env.js";
import { createSessionToken } from "../../services/session.service.js";

export async function registerAuthRoutes(app: FastifyInstance): Promise<void> {
  app.post("/api/v1/auth/session", async (): Promise<SessionResponse> => {
    const session = createSessionToken();
    return {
      token: session.token,
      expiresAt: session.expiresAt,
      mode: env.mode,
    };
  });
}
