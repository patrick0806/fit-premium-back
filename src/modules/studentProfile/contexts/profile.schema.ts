import { z } from 'zod';
import { studentNameSchema } from '@modules/students/contexts/register/register.schema';
import { pendingDocumentsSchema } from '@shared/legal/legal.schema';
import { emailSchema } from '@shared/validation/email.schema';
import { phoneSchema } from '@shared/validation/professional.schema';

export const studentProfileResponse = z.object({
  name: z.string(),
  email: z.email(),
  phoneNumber: z.string().nullable().describe('Digits only.'),
  slug: z
    .string()
    .describe('Of the organization of the session: compare with the address.'),
  pendingDocuments: pendingDocumentsSchema,
  anamnesisOnly: z.boolean().describe('No training until a plan is given.'),
  anamnesisPending: z.boolean(),
  closingOn: z.iso
    .datetime()
    .nullable()
    .describe('When the consultancy is going to be erased.'),
  coachWhatsapp: z
    .string()
    .nullable()
    .describe('Digits only, from the brand page; `null` when not given.'),
});
export type StudentProfileDto = z.infer<typeof studentProfileResponse>;

export const studentContactResponse = studentProfileResponse.extend({
  accessToken: z
    .string()
    .optional()
    .describe('Of the new session, present when something changed.'),
  expiresIn: z.number().optional(),
});

export const updateProfileSchema = z.object({ name: studentNameSchema });
export type UpdateProfileDto = z.infer<typeof updateProfileSchema>;

export const studentContactSchema = z.object({
  email: emailSchema,
  phoneNumber: phoneSchema.nullable().describe('`null` removes it.'),
  currentPassword: z.string().max(4096),
});
export type StudentContactDto = z.infer<typeof studentContactSchema>;
