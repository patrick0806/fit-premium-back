import { z } from 'zod';
import { emailSchema } from '@shared/validation/email.schema';
import { loginSchema } from '@shared/validation/login.schema';
import { newPasswordSchema } from '@shared/validation/password.schema';

/** Of the address the person is on. Checked against the organization. */
const accessCode = z.string().max(32);
const token = z.string().max(200);

export const acceptInviteSchema = z.object({
  accessCode,
  token,
  password: newPasswordSchema,
  termsAccepted: z.literal(true),
  termsVersion: z.string().min(1).max(32),
  privacyAcknowledged: z.literal(true),
  privacyVersion: z.string().min(1).max(32),
});
export type AcceptInviteDto = z.infer<typeof acceptInviteSchema>;

export const studentSignInSchema = z.object({
  accessCode,
  login: loginSchema,
  password: z.string().max(4096),
});
export type StudentSignInDto = z.infer<typeof studentSignInSchema>;

export const studentForgotSchema = z.object({
  accessCode,
  email: emailSchema,
});
export type StudentForgotDto = z.infer<typeof studentForgotSchema>;

export const studentResetSchema = z.object({
  accessCode,
  token,
  password: newPasswordSchema,
});
export type StudentResetDto = z.infer<typeof studentResetSchema>;
