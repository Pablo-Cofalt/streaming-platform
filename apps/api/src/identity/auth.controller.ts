import { Body, Controller, Delete, Get, HttpCode, Param, Post } from "@nestjs/common";
import { ApiBearerAuth, ApiBody, ApiResponse, ApiTags } from "@nestjs/swagger";
import { Throttle } from "@nestjs/throttler";
import { z } from "zod";
import { openApiSchema, ZodPipe } from "../common/zod.js";
import { type AuthContext, CurrentAuth, Public } from "./auth.decorators.js";
import {
  accountResponse,
  authResponse,
  errorResponse,
  type LoginInput,
  loginSchema,
  refreshSchema,
  sessionResponse,
  type SignUpInput,
  signUpSchema,
  tokensResponse,
  uuidParam,
} from "./identity.schemas.js";
import { IdentityService } from "./identity.service.js";

const MINUTE = 60_000;
/** Per IP, and per e-mail on login/sign-up: slows credential stuffing from many IPs too. */
const AUTH_LIMITS = {
  default: { limit: 10, ttl: MINUTE },
  account: { limit: 10, ttl: 15 * MINUTE },
};

const res = (status: number, schema: z.ZodType, description: string) =>
  ApiResponse({ status, description, schema: openApiSchema(schema, "output") });
const error = (status: number, description: string) => res(status, errorResponse, description);

@ApiTags("auth")
@Controller("auth")
export class AuthController {
  constructor(private readonly identity: IdentityService) {}

  @Public()
  @Throttle(AUTH_LIMITS)
  @Post("signup")
  @ApiBody({ schema: openApiSchema(signUpSchema) })
  @res(201, authResponse, "Account, first profile and tokens for this device")
  @error(409, "EMAIL_TAKEN")
  signUp(@Body(new ZodPipe(signUpSchema)) body: SignUpInput) {
    return this.identity.signUp(body);
  }

  @Public()
  @Throttle(AUTH_LIMITS)
  @Post("login")
  @HttpCode(200)
  @ApiBody({ schema: openApiSchema(loginSchema) })
  @res(200, authResponse, "Account, profiles and tokens for this device")
  @error(401, "INVALID_CREDENTIALS")
  login(@Body(new ZodPipe(loginSchema)) body: LoginInput) {
    return this.identity.login(body);
  }

  /** Apps call this shortly before the access token expires; the old refresh token stops working. */
  @Public()
  @Throttle({ default: { limit: 30, ttl: MINUTE } })
  @Post("refresh")
  @HttpCode(200)
  @ApiBody({ schema: openApiSchema(refreshSchema) })
  @res(200, tokensResponse, "New token pair")
  @error(401, "UNAUTHENTICATED: expired, revoked or reused refresh token")
  refresh(@Body(new ZodPipe(refreshSchema)) body: z.infer<typeof refreshSchema>) {
    return this.identity.refresh(body.refreshToken);
  }

  @ApiBearerAuth()
  @Post("logout")
  @HttpCode(204)
  @res(204, z.null(), "Signed out on this device")
  logout(@CurrentAuth() auth: AuthContext) {
    return this.identity.revokeSession(auth.accountId, auth.sessionId);
  }

  @ApiBearerAuth()
  @Get("me")
  @res(200, accountResponse, "The signed-in account")
  me(@CurrentAuth() auth: AuthContext) {
    return this.identity.me(auth.accountId);
  }

  @ApiBearerAuth()
  @Get("sessions")
  @res(200, z.array(sessionResponse), "Signed-in devices, most recent first")
  sessions(@CurrentAuth() auth: AuthContext) {
    return this.identity.listSessions(auth.accountId, auth.sessionId);
  }

  @ApiBearerAuth()
  @Delete("sessions/:id")
  @HttpCode(204)
  @res(204, z.null(), "Device signed out")
  @error(404, "NOT_FOUND")
  revokeSession(@CurrentAuth() auth: AuthContext, @Param("id", new ZodPipe(uuidParam)) id: string) {
    return this.identity.revokeSession(auth.accountId, id);
  }
}
