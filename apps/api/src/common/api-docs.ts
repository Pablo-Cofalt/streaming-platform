import { applyDecorators } from "@nestjs/common";
import { ApiQuery, ApiResponse } from "@nestjs/swagger";
import type { z } from "zod";
import { errorResponse } from "../identity/identity.schemas.js";
import { openApiSchema } from "./zod.js";

/** Documents a response with the same zod schema the code returns. */
export const res = (status: number, schema: z.ZodType, description: string) =>
  ApiResponse({ status, description, schema: openApiSchema(schema, "output") });

/** Documents an error response; `description` is the error code. */
export const error = (status: number, description: string) =>
  res(status, errorResponse, description);

/** Documents every query parameter of a zod object, so the generated client types them. */
export function queryParams(schema: z.ZodObject) {
  const json = openApiSchema(schema) as {
    properties: Record<string, Record<string, unknown>>;
    required?: string[];
  };
  return applyDecorators(
    ...Object.entries(json.properties).map(([name, property]) =>
      ApiQuery({ name, required: json.required?.includes(name) ?? false, schema: property }),
    ),
  );
}
