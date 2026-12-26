/** Claim of the access token with the instant of the administrator sign-in. */
export const ADMIN_SIGNED_IN_AT = 'adminSignedInAt';

/** An administrator signs in again after this, even in use. */
export const ADMIN_SESSION_MS = 12 * 60 * 60 * 1000;

/** Time to set up the authenticator after `admin:create` or `admin:reset`. */
export const ADMIN_ENROLLMENT_MS = 24 * 60 * 60 * 1000;

export const isAdminSessionOver = (signedInAt: unknown, now = Date.now()) =>
  typeof signedInAt !== 'number' || now - signedInAt >= ADMIN_SESSION_MS;
