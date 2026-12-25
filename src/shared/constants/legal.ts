/**
 * Versions of the legal documents published by the frontend and accepted at
 * sign-up. Any change to the texts needs a new date here and in the frontend
 * `lib/legal.ts`; a request with another version is refused with 409.
 */
export const LEGAL_VERSIONS = {
  TERMS: '2026-12-24',
  PRIVACY_POLICY: '2026-12-24',
} as const;

/** Trial length counted from the account creation instant. */
export const TRIAL_DURATION_MS = 14 * 24 * 60 * 60 * 1000;

/** How long the data of an organization is kept after the paid period ends. */
export const RETENTION_MS = 60 * 24 * 60 * 60 * 1000;
