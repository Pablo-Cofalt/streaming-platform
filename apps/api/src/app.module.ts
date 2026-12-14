import { type DynamicModule, Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { APP_GUARD } from "@nestjs/core";
import { ThrottlerModule } from "@nestjs/throttler";
import { CatalogModule } from "./catalog/catalog.module.js";
import { AppThrottlerGuard } from "./common/throttler.guard.js";
import { validateEnv } from "./config/env.js";
import { DatabaseModule } from "./database/database.module.js";
import { HealthModule } from "./health/health.module.js";
import { AuthGuard } from "./identity/auth.guard.js";
import { IdentityModule } from "./identity/identity.module.js";

/** E-mail in the body (login, sign-up), else the client IP. */
function accountTracker(req: Record<string, unknown>): string {
  const email = (req.body as { email?: unknown } | undefined)?.email;
  return typeof email === "string" ? `email:${email.trim().toLowerCase()}` : String(req.ip);
}

@Module({})
export class AppModule {
  /** `env` overrides process.env (tests, scripts). Validation runs here, not at import time. */
  static register(env: Record<string, string> = {}): DynamicModule {
    return {
      module: AppModule,
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          cache: true,
          ignoreEnvFile: true,
          validate: (raw) => validateEnv({ ...raw, ...env }),
        }),
        // In memory: fine for one instance. Move to Redis when the API runs on several (#11).
        ThrottlerModule.forRoot({
          throttlers: [
            { name: "default", limit: 120, ttl: 60_000 },
            { name: "account", limit: 1000, ttl: 60_000, getTracker: accountTracker },
          ],
        }),
        DatabaseModule,
        HealthModule,
        IdentityModule,
        CatalogModule,
      ],
      // Order matters: rate limiting runs before authentication.
      providers: [
        { provide: APP_GUARD, useClass: AppThrottlerGuard },
        { provide: APP_GUARD, useExisting: AuthGuard },
      ],
    };
  }
}
