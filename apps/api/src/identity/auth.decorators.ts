import { createParamDecorator, type ExecutionContext, SetMetadata } from "@nestjs/common";
import type { FastifyRequest } from "fastify";

export interface AuthContext {
  accountId: string;
  sessionId: string;
  /** Read from the database on every request, so revoking admin takes effect at once. */
  role: "viewer" | "admin";
}

export type AuthedRequest = FastifyRequest & { auth?: AuthContext };

export const IS_PUBLIC = "identity:isPublic";

/** Every route requires a valid session unless marked public: forgetting a decorator fails closed. */
export const Public = () => SetMetadata(IS_PUBLIC, true);

export const IS_ADMIN_ONLY = "identity:isAdminOnly";

/** Only accounts with the admin role; everyone else gets 403. */
export const AdminOnly = () => SetMetadata(IS_ADMIN_ONLY, true);

/** The signed-in account and session, set by AuthGuard. */
export const CurrentAuth = createParamDecorator((_: unknown, ctx: ExecutionContext) => {
  const auth = ctx.switchToHttp().getRequest<AuthedRequest>().auth;
  if (!auth) throw new Error("CurrentAuth used on a public route");
  return auth;
});
