import { Controller, Get, Header, Param, Query } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { z } from "zod";
import { error, queryParams, res } from "../common/api-docs.js";
import { ZodPipe } from "../common/zod.js";
import { type AuthContext, CurrentAuth } from "../identity/auth.decorators.js";
import { uuidParam } from "../identity/identity.schemas.js";
import {
  genreResponse,
  homeResponse,
  profileQuery,
  type SearchQuery,
  searchQuery,
  titleDetail,
  type TitleListQuery,
  titleListQuery,
  titlePage,
} from "./catalog.schemas.js";
import { CatalogService } from "./catalog.service.js";

// Per user (private), so shared caches never store it; one minute matches the server cache.
const cacheFor = () => Header("Cache-Control", "private, max-age=60");

/** The catalog as a profile sees it: published titles within its allowed ratings. */
@ApiTags("catalog")
@ApiBearerAuth()
@Controller("catalog")
export class CatalogController {
  constructor(private readonly catalog: CatalogService) {}

  @Get("home")
  @cacheFor()
  @queryParams(profileQuery)
  @res(200, homeResponse, "Home rows with their titles, in order")
  @error(404, "NOT_FOUND (profile)")
  async home(
    @CurrentAuth() auth: AuthContext,
    @Query(new ZodPipe(profileQuery)) query: z.infer<typeof profileQuery>,
  ) {
    return this.catalog.home(await this.catalog.ratingsFor(auth.accountId, query.profileId));
  }

  @Get("titles")
  @cacheFor()
  @queryParams(titleListQuery)
  @res(200, titlePage, "Titles, most recently published first")
  @error(404, "NOT_FOUND (profile)")
  async list(
    @CurrentAuth() auth: AuthContext,
    @Query(new ZodPipe(titleListQuery)) query: TitleListQuery,
  ) {
    return this.catalog.list(query, await this.catalog.ratingsFor(auth.accountId, query.profileId));
  }

  @Get("search")
  @cacheFor()
  @queryParams(searchQuery)
  @res(200, titlePage, "Titles matching the text, best match first")
  @error(400, "VALIDATION_FAILED (text shorter than 2 or longer than 100 characters)")
  @error(404, "NOT_FOUND (profile)")
  async search(
    @CurrentAuth() auth: AuthContext,
    @Query(new ZodPipe(searchQuery)) query: SearchQuery,
  ) {
    return this.catalog.search(
      query,
      await this.catalog.ratingsFor(auth.accountId, query.profileId),
    );
  }

  @Get("titles/:id")
  @cacheFor()
  @queryParams(profileQuery)
  @res(200, titleDetail, "A title with genres, seasons and episodes")
  @error(404, "NOT_FOUND")
  async detail(
    @CurrentAuth() auth: AuthContext,
    @Param("id", new ZodPipe(uuidParam)) id: string,
    @Query(new ZodPipe(profileQuery)) query: z.infer<typeof profileQuery>,
  ) {
    return this.catalog.detail(id, await this.catalog.ratingsFor(auth.accountId, query.profileId));
  }

  @Get("genres")
  @cacheFor()
  @res(200, z.array(genreResponse), "All genres, by name")
  genres() {
    return this.catalog.genres();
  }
}
