/**
 * Versions of the legal documents published by the frontend and accepted at
 * sign-up. Any change to the texts needs a new date here and in the frontend
 * `lib/legal.ts`; a request with another version is refused with 409.
 */
export const LEGAL_VERSIONS = {
  TERMS: '2026-12-26',
  PRIVACY_POLICY: '2026-12-27',
} as const;

/**
 * Text the student accepts before any health data. Same rule: change it and the
 * frontend `lib/legal.ts` together.
 */
export const HEALTH_CONSENT_VERSION = '2026-12-27';
/** Also the version of the questions. */
export const ANAMNESIS_VERSION = '2026-12-27';
