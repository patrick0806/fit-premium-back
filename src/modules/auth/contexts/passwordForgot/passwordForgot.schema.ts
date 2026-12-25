import z from 'zod';
import { emailSchema } from '@shared/validation/email.schema';

export const passwordForgotSchema = z.object({
  email: emailSchema,
});
export type EmailDto = z.infer<typeof passwordForgotSchema>;
