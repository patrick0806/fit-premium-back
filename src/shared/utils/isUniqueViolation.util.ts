const UNIQUE_VIOLATION = '23505';

/** PostgreSQL unique violation, whether the driver error is wrapped by the ORM or not. */
export function isUniqueViolation(error: unknown): boolean {
  const code = (error as { code?: string })?.code;
  const causeCode = (error as { cause?: { code?: string } })?.cause?.code;
  return code === UNIQUE_VIOLATION || causeCode === UNIQUE_VIOLATION;
}

/** Name of the unique index the statement broke, if that is why it failed. */
export function violatedConstraint(error: unknown): string | undefined {
  if (!isUniqueViolation(error)) {
    return undefined;
  }
  const wrapped = error as {
    constraint?: string;
    cause?: { constraint?: string };
  };
  return wrapped.cause?.constraint ?? wrapped.constraint;
}
