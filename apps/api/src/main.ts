import { ConfigService } from "@nestjs/config";
import { SwaggerModule } from "@nestjs/swagger";
import { buildOpenApi, createApp } from "./app.js";
import type { Env } from "./config/env.js";

const app = await createApp();
const config = app.get<ConfigService<Env, true>>(ConfigService);

if (config.get("NODE_ENV", { infer: true }) !== "production") {
  SwaggerModule.setup("docs", app, buildOpenApi(app));
}

await app.listen(config.get("PORT", { infer: true }), "0.0.0.0");
