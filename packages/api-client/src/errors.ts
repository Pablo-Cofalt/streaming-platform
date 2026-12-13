import { errorMessage } from "@streaming/domain";

export interface FieldIssue {
  path: string;
  message: string;
}

/**
 * Every failed call ends here. `message` is ready to show to the user (Spanish);
 * `code` is for app logic, e.g. sending UNAUTHENTICATED to the sign-in screen.
 */
export class ApiError extends Error {
  override readonly name = "ApiError";

  constructor(
    readonly code: string,
    /** HTTP status; 0 when the server could not be reached. */
    readonly status: number,
    readonly retryAfterSeconds?: number,
    readonly issues: FieldIssue[] = [],
  ) {
    super(errorMessage(code, { retryAfterSeconds }));
  }

  static network(): ApiError {
    return new ApiError("NETWORK", 0);
  }

  static async fromResponse(response: Response, body?: unknown): Promise<ApiError> {
    if (body === undefined) body = await response.json().catch(() => undefined);
    const data = (body ?? {}) as { code?: unknown; issues?: unknown };
    const code = typeof data.code === "string" ? data.code : codeForStatus(response.status);
    const retryAfter = Number(response.headers.get("retry-after"));
    return new ApiError(
      code,
      response.status,
      Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : undefined,
      Array.isArray(data.issues) ? (data.issues as FieldIssue[]) : [],
    );
  }
}

function codeForStatus(status: number): string {
  if (status === 401) return "UNAUTHENTICATED";
  if (status === 404) return "NOT_FOUND";
  if (status === 429) return "TOO_MANY_REQUESTS";
  if (status === 400) return "VALIDATION_FAILED";
  return "UNKNOWN";
}
