import { z } from 'zod';

/** Digits only, without the country code of Brazil. */
export const normalizePhone = (value: string) => {
  const digits = value.replace(/\D/g, '');
  return digits.length > 11 && digits.startsWith('55')
    ? digits.slice(2)
    : digits;
};

export const PHONE_PATTERN = /^[1-9]{2}(9\d{8}|[2-8]\d{7})$/;

/** Brazilian phone, stored as area code and number: `11987654321`. */
export const phoneSchema = z
  .string()
  .max(30)
  .meta({
    description: 'Phone with area code. Optional: omit when unknown.',
    example: '(11) 98765-4321',
  })
  .transform(normalizePhone)
  .pipe(z.string().regex(PHONE_PATTERN, 'Invalid phone number'));

/** Professional registration, stored without mask or prefix: `094821GSP`. */
export const crefSchema = z
  .string()
  .max(30)
  .meta({
    description:
      'CREF: six digits, category and state, with or without mask. Optional: omit when unknown.',
    example: '094821GSP',
  })
  .transform((value) =>
    value
      .toUpperCase()
      .replace(/[\s./-]/g, '')
      .replace(/^CREF:?/, ''),
  )
  .pipe(
    z.string().regex(/^\d{6}[GP][A-Z]{2}$/, 'CREF must look like 000000-G/UF'),
  );

/** Company registration, stored without punctuation. */
export const cnpjSchema = z
  .string()
  .max(30)
  .meta({
    description: 'CNPJ with valid check digits. Optional: omit when unknown.',
    example: '11.222.333/0001-81',
  })
  .transform((value) => value.toUpperCase().replace(/[\s./-]/g, ''))
  .pipe(
    z
      .string()
      .regex(/^[A-Z\d]{12}\d{2}$/, { error: 'Invalid CNPJ', abort: true })
      .refine(hasValidCheckDigits, 'Invalid CNPJ'),
  );

/** Module 11, with letters valued by their character code, as in the 2026 format. */
function hasValidCheckDigits(cnpj: string): boolean {
  if (/^(.)\1+$/.test(cnpj)) {
    return false;
  }
  const digitFor = (base: string) => {
    const sum = Array.from(base).reduce((total, char, index) => {
      const weight = ((base.length - 1 - index) % 8) + 2;
      return total + (char.charCodeAt(0) - 48) * weight;
    }, 0);
    const rest = sum % 11;
    return rest < 2 ? 0 : 11 - rest;
  };
  const first = digitFor(cnpj.slice(0, 12));
  const second = digitFor(cnpj.slice(0, 12) + first);
  return cnpj.endsWith(`${first}${second}`);
}
