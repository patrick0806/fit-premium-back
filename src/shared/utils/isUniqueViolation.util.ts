const UNIQUE_VIOLATION = '23505';

/** PostgreSQL unique violation, whether the driver error is wrapped by the ORM or not. */
export function isUniqueViolation(error: unknown): boolean {
  const code = (error as { code?: string })?.code;
  const causeCode = (error as { cause?: { code?: string } })?.cause?.code;
  return code === UNIQUE_VIOLATION || causeCode === UNIQUE_VIOLATION;
}
