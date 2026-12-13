import {
  ConflictException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from "@nestjs/common";
import { and, desc, eq, gt, isNull, sql } from "drizzle-orm";
import { limits } from "@streaming/domain";
import { type Database, DB } from "../database/database.module.js";
import { accounts, profiles, sessions } from "../database/schema.js";
import { unauthenticated } from "./auth.guard.js";
import type { DeviceInput, LoginInput, SignUpInput } from "./identity.schemas.js";
import { hashPassword, verifyAgainstDummy, verifyPassword } from "./passwords.js";
import { ProfilesService } from "./profiles.service.js";
import { hashSecret, parseRefreshToken, sameHash, TokensService } from "./tokens.service.js";

/** Oldest sessions beyond this are signed out, so a leaked password can't pile up devices. */
export const MAX_SESSIONS = limits.sessions;

const invalidCredentials = () =>
  new UnauthorizedException({
    code: "INVALID_CREDENTIALS",
    message: "The e-mail or password is incorrect.",
  });

type Tx = Parameters<Parameters<Database["transaction"]>[0]>[0];

@Injectable()
export class IdentityService {
  private readonly logger = new Logger(IdentityService.name);

  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly tokens: TokensService,
    private readonly profiles: ProfilesService,
  ) {}

  async signUp(input: SignUpInput) {
    // Hash first: the e-mail-taken path then costs the same time as a real sign-up.
    const passwordHash = await hashPassword(input.password);
    try {
      return await this.db.transaction(async (tx) => {
        const [account] = await tx
          .insert(accounts)
          .values({ email: input.email, passwordHash })
          .returning();
        await tx.insert(profiles).values({ accountId: account!.id, name: input.name });
        return this.startSession(tx, account!.id, input.device);
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException({
          code: "EMAIL_TAKEN",
          message: "There is already an account with this e-mail. Sign in instead.",
        });
      }
      throw error;
    }
  }

  async login(input: LoginInput) {
    const [account] = await this.db
      .select({ id: accounts.id, passwordHash: accounts.passwordHash })
      .from(accounts)
      .where(eq(accounts.email, input.email));
    const ok = account
      ? await verifyPassword(account.passwordHash, input.password)
      : await verifyAgainstDummy(input.password);
    // Same error and timing whether the e-mail exists or not.
    if (!account || !ok) throw invalidCredentials();
    return this.db.transaction((tx) => this.startSession(tx, account.id, input.device));
  }

  /**
   * Rotates the refresh token. Presenting an already-used token means it was copied:
   * the whole session is revoked, signing out both the thief and the legitimate device.
   */
  async refresh(refreshToken: string) {
    const parsed = parseRefreshToken(refreshToken);
    if (!parsed) throw unauthenticated();
    const [session] = await this.db
      .select()
      .from(sessions)
      .where(eq(sessions.id, parsed.sessionId));
    if (!session || session.revokedAt || session.expiresAt <= new Date()) {
      throw unauthenticated();
    }

    const presented = hashSecret(parsed.secret);
    if (!sameHash(session.refreshTokenHash, presented)) {
      await this.revoke(session.id);
      this.logger.warn(`Refresh token reuse, session ${session.id} revoked`);
      throw unauthenticated();
    }

    const next = this.tokens.newRefreshSecret();
    const [rotated] = await this.db
      .update(sessions)
      .set({
        refreshTokenHash: next.hash,
        lastUsedAt: new Date(),
        expiresAt: this.refreshExpiry(),
      })
      // Compare-and-set: of two concurrent refreshes with the same token only one wins.
      .where(
        and(
          eq(sessions.id, session.id),
          eq(sessions.refreshTokenHash, presented),
          isNull(sessions.revokedAt),
        ),
      )
      .returning({ id: sessions.id });
    if (!rotated) {
      await this.revoke(session.id);
      throw unauthenticated();
    }
    return this.tokens.pair({ accountId: session.accountId, sessionId: session.id }, next.secret);
  }

  async me(accountId: string) {
    const [account] = await this.db
      .select({ id: accounts.id, email: accounts.email, createdAt: accounts.createdAt })
      .from(accounts)
      .where(eq(accounts.id, accountId));
    if (!account) throw unauthenticated();
    return account;
  }

  /** Signed-in devices, most recently used first. */
  listSessions(accountId: string, currentSessionId: string) {
    return this.db
      .select({
        id: sessions.id,
        deviceName: sessions.deviceName,
        deviceType: sessions.deviceType,
        platform: sessions.platform,
        createdAt: sessions.createdAt,
        lastUsedAt: sessions.lastUsedAt,
      })
      .from(sessions)
      .where(
        and(
          eq(sessions.accountId, accountId),
          isNull(sessions.revokedAt),
          gt(sessions.expiresAt, new Date()),
        ),
      )
      .orderBy(desc(sessions.lastUsedAt))
      .then((rows) => rows.map((r) => ({ ...r, current: r.id === currentSessionId })));
  }

  /** Signs out one device. Another account's session id behaves like a missing one. */
  async revokeSession(accountId: string, sessionId: string) {
    const [revoked] = await this.db
      .update(sessions)
      .set({ revokedAt: new Date() })
      .where(
        and(
          eq(sessions.id, sessionId),
          eq(sessions.accountId, accountId),
          isNull(sessions.revokedAt),
        ),
      )
      .returning({ id: sessions.id });
    if (!revoked) {
      throw new NotFoundException({ code: "NOT_FOUND", message: "That device is not signed in." });
    }
  }

  private async startSession(tx: Tx, accountId: string, device: DeviceInput) {
    const refresh = this.tokens.newRefreshSecret();
    const [session] = await tx
      .insert(sessions)
      .values({
        accountId,
        refreshTokenHash: refresh.hash,
        deviceName: device.name,
        deviceType: device.type,
        platform: device.platform,
        expiresAt: this.refreshExpiry(),
      })
      .returning({ id: sessions.id });
    await tx.execute(sql`
      update ${sessions} set revoked_at = now()
      where account_id = ${accountId} and revoked_at is null and id not in (
        select id from ${sessions}
        where account_id = ${accountId} and revoked_at is null
        order by last_used_at desc limit ${MAX_SESSIONS}
      )`);

    const [account] = await tx
      .select({ id: accounts.id, email: accounts.email, createdAt: accounts.createdAt })
      .from(accounts)
      .where(eq(accounts.id, accountId));
    return {
      account: account!,
      // Returned with the tokens so apps go straight to the profile picker in one request.
      profiles: await this.profiles.list(accountId, tx),
      tokens: await this.tokens.pair({ accountId, sessionId: session!.id }, refresh.secret),
    };
  }

  private revoke(sessionId: string) {
    return this.db
      .update(sessions)
      .set({ revokedAt: new Date() })
      .where(and(eq(sessions.id, sessionId), isNull(sessions.revokedAt)));
  }

  private refreshExpiry() {
    return new Date(Date.now() + this.tokens.refreshTtlMs);
  }
}

function isUniqueViolation(error: unknown): boolean {
  for (let e: unknown = error; e && typeof e === "object"; e = (e as { cause?: unknown }).cause) {
    if ((e as { code?: unknown }).code === "23505") return true;
  }
  return false;
}
