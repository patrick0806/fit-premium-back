/**
 * Versions of the legal documents published by the frontend and accepted at
 * sign-up. Any change to the texts needs a new date here and in the frontend
 * `lib/legal.ts`; a request with another version is refused with 409.
 */
export const LEGAL_VERSIONS = {
  TERMS: '2026-12-25',
  PRIVACY_POLICY: '2026-12-25',
} as const;

/** Trial length counted from the account creation instant. */
export const TRIAL_DURATION_MS = 14 * 24 * 60 * 60 * 1000;
