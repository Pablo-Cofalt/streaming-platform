import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { FastifyAdapter, type NestFastifyApplication } from "@nestjs/platform-fastify";
import { DocumentBuilder, SwaggerModule, type OpenAPIObject } from "@nestjs/swagger";
import { AppModule } from "./app.module.js";

/** Builds the app without listening, so main, tests and the OpenAPI script share one setup. */
export async function createApp(
  options: { logger?: false; env?: Record<string, string> } = {},
): Promise<NestFastifyApplication> {
  const { env, ...nest } = options;
  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule.register(env),
    new FastifyAdapter(),
    // abortOnError: false makes startup errors throw instead of killing the process.
    { ...nest, abortOnError: false },
  );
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
