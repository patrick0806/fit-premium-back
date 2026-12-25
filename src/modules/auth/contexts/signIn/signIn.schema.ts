import { z } from 'zod';
import { loginSchema } from '@shared/validation/login.schema';

export const signInSchema = z.object({
  login: loginSchema,
  password: z.string(),
});
export type SignInDto = z.infer<typeof signInSchema>;
