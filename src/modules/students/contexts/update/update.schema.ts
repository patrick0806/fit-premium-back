import { z } from 'zod';
import { emailSchema } from '@shared/validation/email.schema';
import { phoneSchema } from '@shared/validation/professional.schema';
import { studentNameSchema } from '../register/register.schema';

export const updateStudentSchema = z.object({
  name: studentNameSchema.optional(),
  email: emailSchema.optional().describe('Only while the student is pending.'),
  phoneNumber: phoneSchema
    .nullable()
    .optional()
    .describe('Only while the student is pending. `null` removes it.'),
});
export type UpdateStudentDto = z.infer<typeof updateStudentSchema>;
