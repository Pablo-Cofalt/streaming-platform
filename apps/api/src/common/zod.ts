import { BadRequestException, type PipeTransform } from "@nestjs/common";
import { z } from "zod";

/** Validates and strips a request body/param with a zod schema. Unknown keys are dropped. */
export class ZodPipe<T extends z.ZodType> implements PipeTransform<unknown, z.infer<T>> {
  constructor(private readonly schema: T) {}

  transform(value: unknown): z.infer<T> {
    const result = this.schema.safeParse(value);
    if (!result.success) {
      throw new BadRequestException({
        code: "VALIDATION_FAILED",
        message: "Some fields are invalid.",
        issues: result.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
      });
    }
    return result.data;
  }
}

/** JSON Schema for @ApiBody / @ApiResponse, so the OpenAPI contract matches validation exactly. */
export function openApiSchema(
  schema: z.ZodType,
  io: "input" | "output" = "input",
): Record<string, unknown> {
  const { $schema: _ignored, ...json } = z.toJSONSchema(schema, {
    target: "openapi-3.0",
    io,
  }) as Record<string, unknown>;
  return json;
}
