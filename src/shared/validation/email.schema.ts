import { z } from 'zod';

/** Same rule the library applies to addresses: trimmed, NFC and lower case. */
export const normalizeEmail = (value: string) =>
  value.trim().normalize('NFC').toLowerCase();

export const emailSchema = z
  .string()
  .transform(normalizeEmail)
  .pipe(z.email());
