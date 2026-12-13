import { Module } from "@nestjs/common";
import { AuthController } from "./auth.controller.js";
import { AuthGuard } from "./auth.guard.js";
import { IdentityService } from "./identity.service.js";
import { ProfilesController } from "./profiles.controller.js";
import { ProfilesService } from "./profiles.service.js";
import { TokensService } from "./tokens.service.js";

@Module({
  controllers: [AuthController, ProfilesController],
  providers: [IdentityService, ProfilesService, TokensService, AuthGuard],
  exports: [AuthGuard],
})
export class IdentityModule {}
