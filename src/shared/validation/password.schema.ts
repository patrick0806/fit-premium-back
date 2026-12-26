import { z } from 'zod';

/** Every new password, at sign-up and at reset. */
export const newPasswordSchema = z.string().min(8).max(100);

/** Changing the own password while signed in. */
export const changePasswordSchema = z.object({
  currentPassword: z.string().max(4096),
  newPassword: newPasswordSchema,
});
export type ChangePasswordDto = z.infer<typeof changePasswordSchema>;

export const newSessionResponse = z.object({
  accessToken: z.string().describe('Of the new session.'),
  expiresIn: z.number(),
});
