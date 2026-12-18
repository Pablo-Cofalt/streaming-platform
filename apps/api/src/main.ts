import { ConfigService } from "@nestjs/config";
import { existsSync } from "node:fs";
import fastifyStatic from "@fastify/static";
import { SwaggerModule } from "@nestjs/swagger";
import { buildOpenApi, createApp } from "./app.js";
import type { Env } from "./config/env.js";
import { SAMPLE_IMAGES_DIR } from "./database/sample-images.js";

const app = await createApp();
const config = app.get<ConfigService<Env, true>>(ConfigService);

if (config.get("NODE_ENV", { infer: true }) !== "production") {
  SwaggerModule.setup("docs", app, buildOpenApi(app));
  // Posters of the dev sample catalog, downloaded by `pnpm db:seed`. Public on purpose:
  // public-domain images only, and never in production.
  if (existsSync(SAMPLE_IMAGES_DIR)) {
    await app.register(fastifyStatic, {
      root: SAMPLE_IMAGES_DIR,
      prefix: "/sample-images/",
      decorateReply: false,
      index: false,
      dotfiles: "deny",
    });
  }
}

await app.listen(config.get("PORT", { infer: true }), "0.0.0.0");
