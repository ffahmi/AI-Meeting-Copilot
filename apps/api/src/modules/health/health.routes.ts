import type { FastifyInstance } from "fastify";
import { API_VERSION, type HealthResponse } from "@copilot/shared";
import { env } from "../../config/env.js";

export async function registerHealthRoutes(app: FastifyInstance): Promise<void> {
  app.get("/api/v1/health", async (): Promise<HealthResponse> => {
    return {
      status: "ok",
      mode: env.mode,
      uptimeSeconds: Math.round(process.uptime()),
      version: API_VERSION,
    };
  });
}
