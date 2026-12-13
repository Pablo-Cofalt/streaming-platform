import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { jwtVerify, SignJWT } from "jose";
import type { Env } from "../config/env.js";

const ISSUER = "mira-api";
const AUDIENCE = "mira-apps";
const ALG = "HS256";

export interface AccessClaims {
  accountId: string;
  sessionId: string;
}

export interface TokenPair {
  accessToken: string;
  /** Seconds until the access token expires; apps refresh shortly before. */
  accessTokenExpiresIn: number;
  refreshToken: string;
}

@Injectable()
export class TokensService {
  private readonly key: Uint8Array;
  private readonly accessTtl: number;
  readonly refreshTtlMs: number;

  constructor(config: ConfigService<Env, true>) {
    this.key = new TextEncoder().encode(config.get("JWT_SECRET", { infer: true }));
    this.accessTtl = config.get("ACCESS_TOKEN_TTL_SECONDS", { infer: true });
    this.refreshTtlMs = config.get("REFRESH_TOKEN_TTL_DAYS", { infer: true }) * 86_400_000;
  }

  async signAccess(claims: AccessClaims): Promise<string> {
    return new SignJWT({ sid: claims.sessionId })
      .setProtectedHeader({ alg: ALG, typ: "JWT" })
      .setSubject(claims.accountId)
      .setIssuer(ISSUER)
      .setAudience(AUDIENCE)
      .setIssuedAt()
      .setExpirationTime(`${this.accessTtl}s`)
      .sign(this.key);
  }

  /** Returns null for any invalid token: bad signature, other algorithm, expired, wrong issuer/audience. */
  async verifyAccess(token: string): Promise<AccessClaims | null> {
    try {
      const { payload } = await jwtVerify(token, this.key, {
        algorithms: [ALG],
        issuer: ISSUER,
        audience: AUDIENCE,
      });
      if (typeof payload.sub !== "string" || typeof payload.sid !== "string") return null;
      return { accountId: payload.sub, sessionId: payload.sid };
    } catch {
      return null;
    }
  }

  async pair(claims: AccessClaims, refreshSecret: string): Promise<TokenPair> {
    return {
      accessToken: await this.signAccess(claims),
      accessTokenExpiresIn: this.accessTtl,
      refreshToken: `${claims.sessionId}.${refreshSecret}`,
    };
  }

  /** 256 random bits; only its hash is stored. */
  newRefreshSecret(): { secret: string; hash: string } {
    const secret = randomBytes(32).toString("base64url");
    return { secret, hash: hashSecret(secret) };
  }
}

export function hashSecret(secret: string): string {
  return createHash("sha256").update(secret).digest("hex");
}

export function sameHash(a: string, b: string): boolean {
  const x = Buffer.from(a, "hex");
  const y = Buffer.from(b, "hex");
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Splits `<sessionId>.<secret>`; null if malformed. */
export function parseRefreshToken(token: string): { sessionId: string; secret: string } | null {
  const match = /^([0-9a-f-]{36})\.([A-Za-z0-9_-]{43})$/.exec(token);
  return match ? { sessionId: match[1]!, secret: match[2]! } : null;
}
