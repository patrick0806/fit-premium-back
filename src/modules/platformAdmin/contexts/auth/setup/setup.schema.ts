import { z } from 'zod';

export const confirmAuthenticatorSchema = z.object({
  code: z.string().regex(/^\d{6}$/),
  password: z.string().min(12).max(100),
});
export type ConfirmAuthenticatorDto = z.infer<
  typeof confirmAuthenticatorSchema
>;
