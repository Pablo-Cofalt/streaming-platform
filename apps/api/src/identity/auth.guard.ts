import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { and, eq, gt, isNull } from "drizzle-orm";
import { type Database, DB } from "../database/database.module.js";
import { accounts, sessions } from "../database/schema.js";
import { type AuthedRequest, IS_ADMIN_ONLY, IS_PUBLIC } from "./auth.decorators.js";
import { TokensService } from "./tokens.service.js";

export const unauthenticated = () =>
  new UnauthorizedException({ code: "UNAUTHENTICATED", message: "Please sign in again." });

/**
 * Global guard. Besides the token signature it checks the session row, so signing
 * out or revoking a device takes effect immediately instead of when the token expires.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly tokens: TokensService,
    @Inject(DB) private readonly db: Database,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const req = context.switchToHttp().getRequest<AuthedRequest>();
    const [scheme, token] = (req.headers.authorization ?? "").split(" ");
    if (scheme !== "Bearer" || !token) throw unauthenticated();

    const claims = await this.tokens.verifyAccess(token);
    if (!claims) throw unauthenticated();

    const [session] = await this.db
      .select({ id: sessions.id, role: accounts.role })
      .from(sessions)
      .innerJoin(accounts, eq(accounts.id, sessions.accountId))
      .where(
        and(
          eq(sessions.id, claims.sessionId),
          eq(sessions.accountId, claims.accountId),
          isNull(sessions.revokedAt),
          gt(sessions.expiresAt, new Date()),
        ),
      );
    if (!session) throw unauthenticated();

    const adminOnly = this.reflector.getAllAndOverride<boolean>(IS_ADMIN_ONLY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (adminOnly && session.role !== "admin") {
      throw new ForbiddenException({ code: "FORBIDDEN", message: "Admins only." });
    }

    req.auth = { ...claims, role: session.role };
    return true;
  }
}
