import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post } from "@nestjs/common";
import { ApiBearerAuth, ApiBody, ApiResponse, ApiTags } from "@nestjs/swagger";
import { z } from "zod";
import { openApiSchema, ZodPipe } from "../common/zod.js";
import { type AuthContext, CurrentAuth } from "./auth.decorators.js";
import {
  type CreateProfileInput,
  createProfileSchema,
  errorResponse,
  profileResponse,
  type UpdateProfileInput,
  updateProfileSchema,
  uuidParam,
} from "./identity.schemas.js";
import { ProfilesService } from "./profiles.service.js";

const res = (status: number, schema: z.ZodType, description: string) =>
  ApiResponse({ status, description, schema: openApiSchema(schema, "output") });
const error = (status: number, description: string) => res(status, errorResponse, description);
const idParam = new ZodPipe(uuidParam);

@ApiTags("profiles")
@ApiBearerAuth()
@Controller("profiles")
export class ProfilesController {
  constructor(private readonly profiles: ProfilesService) {}

  @Get()
  @res(200, z.array(profileResponse), "Profiles of the account, oldest first")
  list(@CurrentAuth() auth: AuthContext) {
    return this.profiles.list(auth.accountId);
  }

  @Post()
  @ApiBody({ schema: openApiSchema(createProfileSchema) })
  @res(201, profileResponse, "Created profile")
  @error(409, "PROFILE_LIMIT")
  create(
    @CurrentAuth() auth: AuthContext,
    @Body(new ZodPipe(createProfileSchema)) body: CreateProfileInput,
  ) {
    return this.profiles.create(auth.accountId, body);
  }

  @Patch(":id")
  @ApiBody({ schema: openApiSchema(updateProfileSchema) })
  @res(200, profileResponse, "Updated profile")
  @error(404, "NOT_FOUND")
  update(
    @CurrentAuth() auth: AuthContext,
    @Param("id", idParam) id: string,
    @Body(new ZodPipe(updateProfileSchema)) body: UpdateProfileInput,
  ) {
    return this.profiles.update(auth.accountId, id, body);
  }

  @Delete(":id")
  @HttpCode(204)
  @res(204, z.null(), "Deleted")
  @error(404, "NOT_FOUND")
  @error(409, "LAST_PROFILE")
  remove(@CurrentAuth() auth: AuthContext, @Param("id", idParam) id: string) {
    return this.profiles.remove(auth.accountId, id);
  }
}
