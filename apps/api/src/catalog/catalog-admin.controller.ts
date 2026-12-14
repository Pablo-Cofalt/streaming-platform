import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from "@nestjs/common";
import { ApiBearerAuth, ApiBody, ApiTags } from "@nestjs/swagger";
import { z } from "zod";
import { error, queryParams, res } from "../common/api-docs.js";
import { openApiSchema, ZodPipe } from "../common/zod.js";
import { AdminOnly, type AuthContext, CurrentAuth } from "../identity/auth.decorators.js";
import { uuidParam } from "../identity/identity.schemas.js";
import {
  type AdminTitleListQuery,
  adminTitleDetail,
  adminTitleListQuery,
  adminTitlePage,
  episodeAdminResponse,
  type EpisodeInput,
  episodeInput,
  type EpisodeUpdate,
  episodeUpdate,
  type GenreInput,
  genreInput,
  genreResponse,
  type GenreUpdate,
  genreUpdate,
  type RailInput,
  railInput,
  railResponse,
  type RailUpdate,
  railUpdate,
  seasonAdminResponse,
  type SeasonInput,
  seasonInput,
  type SeasonUpdate,
  seasonUpdate,
  type TitleInput,
  titleInput,
  type TitleUpdate,
  titleUpdate,
} from "./catalog.schemas.js";
import { CatalogAdminService } from "./catalog-admin.service.js";

const id = () => Param("id", new ZodPipe(uuidParam));

/** Catalog management for the admin panel (#17). Non-admin accounts get 403. */
@ApiTags("admin-catalog")
@ApiBearerAuth()
@AdminOnly()
@error(403, "FORBIDDEN")
@Controller("admin/catalog")
export class CatalogAdminController {
  constructor(private readonly admin: CatalogAdminService) {}

  // ---------- Titles ----------

  @Get("titles")
  @queryParams(adminTitleListQuery)
  @res(200, adminTitlePage, "All titles, drafts included, most recently changed first")
  listTitles(@Query(new ZodPipe(adminTitleListQuery)) query: AdminTitleListQuery) {
    return this.admin.listTitles(query);
  }

  @Get("titles/:id")
  @res(200, adminTitleDetail, "A title, published or not")
  @error(404, "NOT_FOUND")
  getTitle(@id() titleId: string) {
    return this.admin.getTitle(titleId);
  }

  @Post("titles")
  @ApiBody({ schema: openApiSchema(titleInput) })
  @res(201, adminTitleDetail, "Created, as a draft")
  @error(409, "ALREADY_EXISTS (slug)")
  createTitle(@CurrentAuth() auth: AuthContext, @Body(new ZodPipe(titleInput)) input: TitleInput) {
    return this.admin.createTitle(auth, input);
  }

  @Patch("titles/:id")
  @ApiBody({ schema: openApiSchema(titleUpdate) })
  @res(200, adminTitleDetail, "Updated")
  @error(404, "NOT_FOUND")
  @error(409, "ALREADY_EXISTS (slug)")
  updateTitle(
    @CurrentAuth() auth: AuthContext,
    @id() titleId: string,
    @Body(new ZodPipe(titleUpdate)) input: TitleUpdate,
  ) {
    return this.admin.updateTitle(auth, titleId, input);
  }

  @Post("titles/:id/publish")
  @HttpCode(200)
  @res(200, adminTitleDetail, "Visible to viewers")
  @error(404, "NOT_FOUND")
  publish(@CurrentAuth() auth: AuthContext, @id() titleId: string) {
    return this.admin.setPublished(auth, titleId, true);
  }

  @Post("titles/:id/unpublish")
  @HttpCode(200)
  @res(200, adminTitleDetail, "Hidden from viewers")
  @error(404, "NOT_FOUND")
  unpublish(@CurrentAuth() auth: AuthContext, @id() titleId: string) {
    return this.admin.setPublished(auth, titleId, false);
  }

  @Delete("titles/:id")
  @HttpCode(204)
  @res(204, z.null(), "Deleted with its seasons and episodes")
  @error(404, "NOT_FOUND")
  deleteTitle(@CurrentAuth() auth: AuthContext, @id() titleId: string) {
    return this.admin.deleteTitle(auth, titleId);
  }

  // ---------- Seasons and episodes ----------

  @Post("titles/:id/seasons")
  @ApiBody({ schema: openApiSchema(seasonInput) })
  @res(201, seasonAdminResponse, "Created")
  @error(404, "NOT_FOUND")
  @error(409, "ALREADY_EXISTS (season number)")
  createSeason(
    @CurrentAuth() auth: AuthContext,
    @id() titleId: string,
    @Body(new ZodPipe(seasonInput)) input: SeasonInput,
  ) {
    return this.admin.createSeason(auth, titleId, input);
  }

  @Patch("seasons/:id")
  @ApiBody({ schema: openApiSchema(seasonUpdate) })
  @res(200, seasonAdminResponse, "Updated")
  @error(404, "NOT_FOUND")
  updateSeason(
    @CurrentAuth() auth: AuthContext,
    @id() seasonId: string,
    @Body(new ZodPipe(seasonUpdate)) input: SeasonUpdate,
  ) {
    return this.admin.updateSeason(auth, seasonId, input);
  }

  @Delete("seasons/:id")
  @HttpCode(204)
  @res(204, z.null(), "Deleted with its episodes")
  @error(404, "NOT_FOUND")
  deleteSeason(@CurrentAuth() auth: AuthContext, @id() seasonId: string) {
    return this.admin.deleteSeason(auth, seasonId);
  }

  @Post("seasons/:id/episodes")
  @ApiBody({ schema: openApiSchema(episodeInput) })
  @res(201, episodeAdminResponse, "Created")
  @error(404, "NOT_FOUND")
  @error(409, "ALREADY_EXISTS (episode number)")
  createEpisode(
    @CurrentAuth() auth: AuthContext,
    @id() seasonId: string,
    @Body(new ZodPipe(episodeInput)) input: EpisodeInput,
  ) {
    return this.admin.createEpisode(auth, seasonId, input);
  }

  @Patch("episodes/:id")
  @ApiBody({ schema: openApiSchema(episodeUpdate) })
  @res(200, episodeAdminResponse, "Updated")
  @error(404, "NOT_FOUND")
  updateEpisode(
    @CurrentAuth() auth: AuthContext,
    @id() episodeId: string,
    @Body(new ZodPipe(episodeUpdate)) input: EpisodeUpdate,
  ) {
    return this.admin.updateEpisode(auth, episodeId, input);
  }

  @Delete("episodes/:id")
  @HttpCode(204)
  @res(204, z.null(), "Deleted")
  @error(404, "NOT_FOUND")
  deleteEpisode(@CurrentAuth() auth: AuthContext, @id() episodeId: string) {
    return this.admin.deleteEpisode(auth, episodeId);
  }

  // ---------- Genres ----------

  @Get("genres")
  @res(200, z.array(genreResponse), "All genres")
  listGenres() {
    return this.admin.listGenres();
  }

  @Post("genres")
  @ApiBody({ schema: openApiSchema(genreInput) })
  @res(201, genreResponse, "Created")
  @error(409, "ALREADY_EXISTS (slug)")
  createGenre(@CurrentAuth() auth: AuthContext, @Body(new ZodPipe(genreInput)) input: GenreInput) {
    return this.admin.createGenre(auth, input);
  }

  @Patch("genres/:id")
  @ApiBody({ schema: openApiSchema(genreUpdate) })
  @res(200, genreResponse, "Updated")
  @error(404, "NOT_FOUND")
  updateGenre(
    @CurrentAuth() auth: AuthContext,
    @id() genreId: string,
    @Body(new ZodPipe(genreUpdate)) input: GenreUpdate,
  ) {
    return this.admin.updateGenre(auth, genreId, input);
  }

  @Delete("genres/:id")
  @HttpCode(204)
  @res(204, z.null(), "Deleted and removed from its titles")
  @error(404, "NOT_FOUND")
  deleteGenre(@CurrentAuth() auth: AuthContext, @id() genreId: string) {
    return this.admin.deleteGenre(auth, genreId);
  }

  // ---------- Home rows ----------

  @Get("rails")
  @res(200, z.array(railResponse), "Home rows, in order")
  listRails() {
    return this.admin.listRails();
  }

  @Post("rails")
  @ApiBody({ schema: openApiSchema(railInput) })
  @res(201, railResponse, "Created")
  createRail(@CurrentAuth() auth: AuthContext, @Body(new ZodPipe(railInput)) input: RailInput) {
    return this.admin.createRail(auth, input);
  }

  @Patch("rails/:id")
  @ApiBody({ schema: openApiSchema(railUpdate) })
  @res(200, railResponse, "Updated; titleIds replaces the row's titles")
  @error(404, "NOT_FOUND")
  updateRail(
    @CurrentAuth() auth: AuthContext,
    @id() railId: string,
    @Body(new ZodPipe(railUpdate)) input: RailUpdate,
  ) {
    return this.admin.updateRail(auth, railId, input);
  }

  @Delete("rails/:id")
  @HttpCode(204)
  @res(204, z.null(), "Deleted")
  @error(404, "NOT_FOUND")
  deleteRail(@CurrentAuth() auth: AuthContext, @id() railId: string) {
    return this.admin.deleteRail(auth, railId);
  }
}
