import { HttpException, HttpStatus, Injectable } from "@nestjs/common";
import { ThrottlerGuard, type ThrottlerLimitDetail } from "@nestjs/throttler";
import type { ExecutionContext } from "@nestjs/common";

/** Same error shape as the rest of the API; Retry-After tells apps how long to wait. */
@Injectable()
export class AppThrottlerGuard extends ThrottlerGuard {
  protected override async throwThrottlingException(
    _context: ExecutionContext,
    detail: ThrottlerLimitDetail,
  ): Promise<void> {
    const minutes = Math.max(1, Math.ceil(detail.timeToBlockExpire / 60));
    throw new HttpException(
      {
        code: "TOO_MANY_REQUESTS",
        message: `Too many attempts. Try again in ${minutes} minute${minutes > 1 ? "s" : ""}.`,
        retryAfterSeconds: detail.timeToBlockExpire,
      },
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }
}
