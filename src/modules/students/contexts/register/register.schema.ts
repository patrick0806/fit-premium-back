import { z } from 'zod';
import { emailSchema } from '@shared/validation/email.schema';
import { phoneSchema } from '@shared/validation/professional.schema';
import { isPlainLine, isVisible } from '@shared/validation/text';
import { studentDetail } from '../studentView';

export const studentNameSchema = z
  .string()
  .trim()
  .min(2)
  .max(120)
  .refine((value) => isPlainLine(value) && isVisible(value), 'Invalid text');

export const registerStudentSchema = z.object({
  name: studentNameSchema,
  email: emailSchema,
  phoneNumber: phoneSchema.optional(),
  forAnamnesis: z
    .boolean()
    .optional()
    .describe('No free seat needed and no access invite by email.'),
});
export type RegisterStudentDto = z.infer<typeof registerStudentSchema>;

export const studentWithInviteResponse = studentDetail.extend({
  inviteSent: z
    .boolean()
    .optional()
    .describe('Present when an invite was due. `false` if the mail failed.'),
});
