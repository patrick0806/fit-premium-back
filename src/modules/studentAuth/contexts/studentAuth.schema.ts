import { phoneSchema } from '@shared/validation/professional.schema';
import { z } from 'zod';
import { emailSchema } from '@shared/validation/email.schema';
import { loginSchema } from '@shared/validation/login.schema';
import { newPasswordSchema } from '@shared/validation/password.schema';

/** Of the address the person is on. Checked against the organization. */
const slug = z.string().max(50);
const token = z.string().max(200);

export const acceptInviteSchema = z.object({
  slug,
  token,
  password: newPasswordSchema,
  termsAccepted: z.literal(true),
  termsVersion: z.string().min(1).max(32),
  privacyAcknowledged: z.literal(true),
  privacyVersion: z.string().min(1).max(32),
  email: emailSchema.optional(),
  phoneNumber: phoneSchema.optional(),
});
export type AcceptInviteDto = z.infer<typeof acceptInviteSchema>;

export const inviteInfoSchema = z.object({ slug, token });
export type InviteInfoDto = z.infer<typeof inviteInfoSchema>;

export const studentSignInSchema = z.object({
  slug,
  login: loginSchema,
  password: z.string().max(4096),
});
export type StudentSignInDto = z.infer<typeof studentSignInSchema>;

export const studentForgotSchema = z.object({
  slug,
  email: emailSchema,
});
export type StudentForgotDto = z.infer<typeof studentForgotSchema>;

export const studentResetSchema = z.object({
  slug,
  token,
  password: newPasswordSchema,
});
export type StudentResetDto = z.infer<typeof studentResetSchema>;
