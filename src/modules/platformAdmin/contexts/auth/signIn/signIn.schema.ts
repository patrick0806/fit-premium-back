import { z } from 'zod';
import { emailSchema } from '@shared/validation/email.schema';

export const adminSignInSchema = z.object({
  email: emailSchema,
  password: z.string().max(100),
  code: z.string().max(10).optional(),
  recoveryCode: z.string().max(20).optional(),
});
export type AdminSignInDto = z.infer<typeof adminSignInSchema>;
