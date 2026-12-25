import { z } from 'zod';
import { emailSchema } from '@shared/validation/email.schema';

export const signUpSchema = z.object({
  name: z.string().trim().min(3).max(100),
  barbershopName: z.string().trim().min(2).max(120),
  email: emailSchema,
  password: z.string().min(8).max(100),
  termsAccepted: z.literal(true),
  termsVersion: z.string().min(1).max(32),
  privacyAcknowledged: z.literal(true),
  privacyVersion: z.string().min(1).max(32),
});
export type SignUpDto = z.infer<typeof signUpSchema>;
