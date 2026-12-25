import { z } from 'zod';
import { emailSchema } from '@shared/validation/email.schema';

export const signInSchema = z.object({
  email: emailSchema,
  password: z.string(),
});
export type SignInDto = z.infer<typeof signInSchema>;
