import { applyDecorators, type ExecutionContext, SetMetadata } from '@nestjs/common';
import { minutes, Throttle, type ThrottlerOptions } from '@nestjs/throttler';
import { normalizeEmail } from '@shared/validation/email.schema';

const ACCOUNT_THROTTLE_KEY = 'barberagenda:accountThrottle';

/**
 * Second limit, per (email, IP), for the routes where the body names an
 * account. It adds to the per-IP limit and never replaces it, so varying the
 * email does not give a caller new attempts.
 */
export function AccountThrottle(limit: number, ttl: number) {
  return applyDecorators(
    SetMetadata(ACCOUNT_THROTTLE_KEY, true),
    Throttle({ account: { limit, ttl } }),
  );
}

export const accountThrottler: ThrottlerOptions = {
  name: 'account',
  limit: 5,
  ttl: minutes(10),
  skipIf: (context: ExecutionContext) =>
    !Reflect.getMetadata(ACCOUNT_THROTTLE_KEY, context.getHandler()),
  getTracker: (req) => {
    const email = typeof req.body?.email === 'string' ? normalizeEmail(req.body.email) : '';
    return `${email}|${req.ip}`;
  },
};
