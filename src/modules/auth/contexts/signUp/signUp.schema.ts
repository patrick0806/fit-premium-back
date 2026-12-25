import { z } from 'zod';
import { emailSchema } from '@shared/validation/email.schema';
import { newPasswordSchema } from '@shared/validation/password.schema';
import {
  cnpjSchema,
  crefSchema,
  phoneSchema,
} from '@shared/validation/professional.schema';
import { isPlainLine, isVisible } from '@shared/validation/text';

const nameSchema = (min: number, max: number) =>
  z
    .string()
    .trim()
    .min(min)
    .max(max)
    .refine((value) => isPlainLine(value) && isVisible(value), 'Invalid text');

export const signUpSchema = z.object({
  name: nameSchema(3, 100),
  organizationName: nameSchema(2, 120),
  email: emailSchema,
  password: newPasswordSchema,
  phoneNumber: phoneSchema.optional(),
  cref: crefSchema.optional(),
  cnpj: cnpjSchema.optional(),
  termsAccepted: z.literal(true),
  termsVersion: z.string().min(1).max(32),
  privacyAcknowledged: z.literal(true),
  privacyVersion: z.string().min(1).max(32),
});
export type SignUpDto = z.infer<typeof signUpSchema>;
