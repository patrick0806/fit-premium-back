import type { FastifyReply, FastifyRequest } from 'fastify';

/** Name with the `__Host-` prefix: browsers accept it only with `Secure`, `Path=/` and no `Domain`. */
export const REFRESH_COOKIE_NAME = '__Host-refresh';

/** Matches the refresh-token `ttl` configured in the AuthenticationModule (30 days). */
export const REFRESH_COOKIE_MAX_AGE_SECONDS = 30 * 24 * 60 * 60;

const attributes = {
  httpOnly: true,
  secure: true,
  sameSite: 'strict' as const,
  path: '/',
};

export function setRefreshCookie(reply: FastifyReply, token: string): void {
  reply.setCookie(REFRESH_COOKIE_NAME, token, {
    ...attributes,
    maxAge: REFRESH_COOKIE_MAX_AGE_SECONDS,
  });
}

export function clearRefreshCookie(reply: FastifyReply): void {
  reply.clearCookie(REFRESH_COOKIE_NAME, attributes);
}

export function readRefreshCookie(request: FastifyRequest): string | undefined {
  return request.cookies[REFRESH_COOKIE_NAME] || undefined;
}
