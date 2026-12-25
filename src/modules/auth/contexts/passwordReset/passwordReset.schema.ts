import z from 'zod';
import { newPasswordSchema } from '@shared/validation/password.schema';

export const resetPasswordSchema = z.object({
  token: z.string(),
  password: newPasswordSchema,
});
export type ResetPasswordDto = z.infer<typeof resetPasswordSchema>;
