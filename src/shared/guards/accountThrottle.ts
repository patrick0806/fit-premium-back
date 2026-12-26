import {
  applyDecorators,
  type ExecutionContext,
  SetMetadata,
} from '@nestjs/common';
import { minutes, Throttle, type ThrottlerOptions } from '@nestjs/throttler';
import { normalizeLogin } from '@shared/validation/login.schema';

const ACCOUNT_THROTTLE_KEY = 'premiumfit:accountThrottle';

/**
 * Second limit, per (account, IP), for the routes where the body names an
 * account: `login` or `email`, inside the organization `slug` when there is one. It
 * adds to the per-IP limit and never replaces it, so varying the value does not
 * give a caller new attempts. Mask variations of a phone count together.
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
    const text = (value: unknown) => (typeof value === 'string' ? value : '');
    const account = normalizeLogin(text(req.body?.login ?? req.body?.email));
    return `${text(req.body?.slug)}|${account}|${req.ip}`;
  },
};

/** Subject claimed by the bearer token. A forged one is refused right after. */
const claimedSubject = (authorization: unknown): string => {
  try {
    const payload =
      typeof authorization === 'string' ? authorization.split('.')[1] : '';
    return String(JSON.parse(Buffer.from(payload, 'base64url').toString()).sub);
  } catch {
    return '';
  }
};

/** Limit per (signed-in account, IP), for routes that ask the current password. */
export function SessionThrottle(limit: number, ttl: number) {
  return applyDecorators(
    SetMetadata(ACCOUNT_THROTTLE_KEY, true),
    Throttle({
      account: {
        limit,
        ttl,
        getTracker: (req) =>
          `${claimedSubject(req.headers?.authorization)}|${req.ip}`,
      },
    }),
  );
}
