import { BadRequestException, ConflictException } from "@nestjs/common";

/** Postgres error code, whether thrown by pg directly or wrapped by Drizzle. */
function pgCode(error: unknown): string | undefined {
  for (
    let e = error as { code?: unknown; cause?: unknown } | undefined;
    e;
    e = e.cause as typeof e
  ) {
    if (typeof e.code === "string" && /^[0-9A-Z]{5}$/.test(e.code)) return e.code;
  }
  return undefined;
}

/** Turns constraint violations into 409/400 answers; anything else is rethrown untouched. */
export function mapDbError(error: unknown): unknown {
  switch (pgCode(error)) {
    case "23505": // unique_violation
      return new ConflictException({
        code: "ALREADY_EXISTS",
        message: "Something with that slug or number already exists.",
      });
    case "23503": // foreign_key_violation
      return new BadRequestException({
        code: "VALIDATION_FAILED",
        message: "It refers to a genre or title that doesn't exist.",
      });
    default:
      return error;
  }
}
