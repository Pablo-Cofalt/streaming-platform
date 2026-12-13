import { z } from "zod";

const csv = z
  .string()
  .default("")
  .transform((s) =>
    s
      .split(",")
      .map((v) => v.trim())
      .filter(Boolean),
  );

export const envSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    PORT: z.coerce.number().int().positive().default(3000),
    DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
    /** HMAC key for access tokens. Generate with: openssl rand -base64 48 */
    JWT_SECRET: z.string().min(32, "must be at least 32 characters"),
    ACCESS_TOKEN_TTL_SECONDS: z.coerce.number().int().min(60).max(3600).default(900),
    REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(30),
    /** Browser origins allowed to call the API (web and admin apps). Native apps need none. */
    CORS_ORIGINS: csv,
    /** Only true behind a trusted load balancer; otherwise X-Forwarded-For could fake client IPs. */
    TRUST_PROXY: z
      .enum(["true", "false"])
      .default("false")
      .transform((v) => v === "true"),
  })
  .refine((env) => env.NODE_ENV !== "production" || !env.JWT_SECRET.startsWith("change-me"), {
    path: ["JWT_SECRET"],
    message: "still the example value from .env.example",
  });

export type Env = z.infer<typeof envSchema>;

/** Used by ConfigModule: fails fast at startup with every invalid variable listed. */
export function validateEnv(raw: Record<string, unknown>): Env {
  const result = envSchema.safeParse(raw);
  if (!result.success) {
    const issues = result.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`);
    throw new Error(`Invalid environment:\n  ${issues.join("\n  ")}`);
  }
  return result.data;
}
