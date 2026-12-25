import type { FastifyReply, FastifyRequest } from 'fastify';

/** Name with the `__Host-` prefix: browsers accept it only with `Secure`, `Path=/` and no `Domain`. */
export const REFRESH_COOKIE_NAME = '__Host-refresh';
/** Apart from the owner one, so both sessions live in the same browser. */
export const STUDENT_REFRESH_COOKIE_NAME = '__Host-student-refresh';

/** Matches the refresh-token `ttl` configured in the AuthenticationModule (30 days). */
export const REFRESH_COOKIE_MAX_AGE_SECONDS = 30 * 24 * 60 * 60;

const attributes = {
  httpOnly: true,
  secure: true,
  sameSite: 'strict' as const,
  path: '/',
};

const refreshCookie = (name: string) => ({
  set: (reply: FastifyReply, token: string): void => {
    reply.setCookie(name, token, {
      ...attributes,
      maxAge: REFRESH_COOKIE_MAX_AGE_SECONDS,
    });
  },
  clear: (reply: FastifyReply): void => {
    reply.clearCookie(name, attributes);
  },
  read: (request: FastifyRequest): string | undefined =>
    request.cookies[name] || undefined,
});

export const {
  set: setRefreshCookie,
  clear: clearRefreshCookie,
  read: readRefreshCookie,
} = refreshCookie(REFRESH_COOKIE_NAME);

export const studentRefreshCookie = refreshCookie(STUDENT_REFRESH_COOKIE_NAME);
