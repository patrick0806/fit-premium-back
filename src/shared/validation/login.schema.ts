import { z } from 'zod';
import { normalizeEmail } from './email.schema';
import { normalizePhone, PHONE_PATTERN } from './professional.schema';

/** A value with `@` is an email; anything else is read as a phone. */
export const isEmailLogin = (login: string) => login.includes('@');

export const normalizeLogin = (value: string) =>
  isEmailLogin(value) ? normalizeEmail(value) : normalizePhone(value);

/** The single sign-in field of owners and students. */
export const loginSchema = z
  .string()
  .max(255)
  .meta({
    description: 'Email or phone, with or without mask.',
    example: '(11) 98765-4321',
  })
  .transform(normalizeLogin)
  .pipe(
    z
      .string()
      .refine(
        (value) =>
          isEmailLogin(value)
            ? z.email().safeParse(value).success
            : PHONE_PATTERN.test(value),
        'Enter a valid email or phone',
      ),
  );
