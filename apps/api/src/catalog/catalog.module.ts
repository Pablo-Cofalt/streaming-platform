import { Module } from "@nestjs/common";
import { CatalogAdminController } from "./catalog-admin.controller.js";
import { CatalogAdminService } from "./catalog-admin.service.js";
import { CatalogController } from "./catalog.controller.js";
import { CatalogCache, CatalogService } from "./catalog.service.js";

@Module({
  controllers: [CatalogController, CatalogAdminController],
  providers: [CatalogCache, CatalogService, CatalogAdminService],
})
export class CatalogModule {}
