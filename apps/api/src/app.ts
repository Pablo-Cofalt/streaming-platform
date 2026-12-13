import "reflect-metadata";
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import { ConfigService } from "@nestjs/config";
import { NestFactory } from "@nestjs/core";
import { FastifyAdapter, type NestFastifyApplication } from "@nestjs/platform-fastify";
import { DocumentBuilder, SwaggerModule, type OpenAPIObject } from "@nestjs/swagger";
import { AppModule } from "./app.module.js";
import { type Env, validateEnv } from "./config/env.js";

/** Builds the app without listening, so main, tests and the OpenAPI script share one setup. */
export async function createApp(
  options: { logger?: false; env?: Record<string, string> } = {},
): Promise<NestFastifyApplication> {
  const { env, ...nest } = options;
  // Read before Nest starts: the adapter needs it at construction.
  const { TRUST_PROXY } = validateEnv({ ...process.env, ...env });
  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule.register(env),
    // 100 KB is plenty for JSON; larger bodies are rejected before parsing.
    new FastifyAdapter({ bodyLimit: 100 * 1024, trustProxy: TRUST_PROXY }),
    // abortOnError: false makes startup errors throw instead of killing the process.
    { ...nest, abortOnError: false },
  );
  const config = app.get<ConfigService<Env, true>>(ConfigService);
  await app.register(helmet, {
    // /docs (Swagger UI) needs inline scripts and styles; it is off in production.
    contentSecurityPolicy: config.get("NODE_ENV", { infer: true }) === "production",
  });
  await app.register(cors, {
    // Only listed browser origins. Native apps don't send Origin and are unaffected.
    origin: config.get("CORS_ORIGINS", { infer: true }),
    methods: ["GET", "POST", "PATCH", "DELETE"],
    allowedHeaders: ["authorization", "content-type"],
    maxAge: 600,
  });
  app.enableShutdownHooks();
  return app;
}

export function buildOpenApi(app: NestFastifyApplication): OpenAPIObject {
  const config = new DocumentBuilder()
    .setTitle("Mirá API")
    .setDescription("Streaming platform API: catalog, accounts, playback and live TV.")
    .setVersion("0.1.0")
    .build();
  return SwaggerModule.createDocument(app, config);
}
