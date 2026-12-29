import Fastify from "fastify";
import cors from "@fastify/cors";
import rateLimit from "@fastify/rate-limit";
import websocket from "@fastify/websocket";
import { env } from "./config/env.js";
import { registerHealthRoutes } from "./modules/health/health.routes.js";
import { registerAuthRoutes } from "./modules/auth/auth.routes.js";
import { registerTranslationRoutes } from "./modules/translation/translation.routes.js";
import { registerTranscriptionGateway } from "./websocket/transcription.gateway.js";

const app = Fastify({
  logger: true,
  bodyLimit: 64 * 1024,
});

await app.register(cors, {
  origin: (origin, callback) => {
    if (!origin) {
      callback(null, true);
      return;
    }
    if (
      origin.startsWith("chrome-extension://") ||
      env.corsOrigins.includes(origin) ||
      origin.startsWith("http://127.0.0.1:") ||
      origin.startsWith("http://localhost:")
    ) {
      callback(null, true);
      return;
    }
    callback(new Error("Origin not allowed by CORS"), false);
  },
  credentials: false,
});

await app.register(rateLimit, {
  max: 120,
  timeWindow: "1 minute",
});

await app.register(websocket, {
  options: {
    maxPayload: 128 * 1024,
  },
});

await registerHealthRoutes(app);
await registerAuthRoutes(app);
await registerTranslationRoutes(app);
await registerTranscriptionGateway(app);

app.setErrorHandler((error, _request, reply) => {
  const errObj = error as { statusCode?: number; message?: string };
  const statusCode = errObj.statusCode ?? 500;
  reply.status(statusCode).send({
    code: statusCode === 429 ? "RATE_LIMITED" : "INTERNAL_ERROR",
    message: errObj.message || "Unexpected server error.",
  });
});

try {
  await app.listen({ port: env.port, host: env.host });
  app.log.info(
    `AI Meeting Copilot API ready at http://${env.host}:${env.port} (mode: ${env.mode})`,
  );
} catch (err) {
  app.log.error(err);
  process.exit(1);
}
