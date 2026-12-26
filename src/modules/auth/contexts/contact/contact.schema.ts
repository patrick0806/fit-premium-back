import { z } from 'zod';
import { emailSchema } from '@shared/validation/email.schema';
import { phoneSchema } from '@shared/validation/professional.schema';
import { meResponse } from '../me/me.schema';

export const updateContactSchema = z.object({
  email: emailSchema,
  phoneNumber: phoneSchema.nullable().describe('`null` removes it.'),
  currentPassword: z.string().max(4096),
});
export type UpdateContactDto = z.infer<typeof updateContactSchema>;

export const updateContactResponse = meResponse.extend({
  accessToken: z
    .string()
    .optional()
    .describe('Of the new session, present when something changed.'),
  expiresIn: z.number().optional(),
  verificationEmailSent: z
    .boolean()
    .optional()
    .describe('Present when the email changed. `false` if the mail failed.'),
});
