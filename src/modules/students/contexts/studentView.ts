import { z } from 'zod';
import {
  StudentStatus,
  type Student,
  type StudentLink,
} from '@config/database/schema';
import { inviteOf } from './invite/inviteState';

const invite = z
  .object({
    state: z
      .enum(['VALID', 'EXPIRED', 'NOT_SENT'])
      .describe('Valid while the link of either channel is.'),
    emailCreatedAt: z.iso.datetime().nullable(),
    whatsappCreatedAt: z.iso.datetime().nullable(),
  })
  .nullable()
  .describe('`null` once the student is no longer pending.');

export const studentSummary = z.object({
  id: z.uuid(),
  name: z.string(),
  email: z.email(),
  phoneNumber: z.string().nullable().describe('Digits only.'),
  status: z.enum(StudentStatus),
  createdAt: z.iso.datetime(),
  invite,
});
export type StudentSummaryDto = z.infer<typeof studentSummary>;

export const studentDetail = studentSummary.extend({
  activatedAt: z.iso.datetime().nullable(),
  notes: z.string().nullable().describe('Never returned to the student.'),
});
export type StudentDetailDto = z.infer<typeof studentDetail>;

/** Fields one by one: a new column, such as the password, is not exposed. */
export function toSummary(
  student: Student,
  links: StudentLink[],
): StudentSummaryDto {
  return {
    id: student.id,
    name: student.name,
    email: student.email,
    phoneNumber: student.phoneNumber,
    status: student.status,
    createdAt: student.createdAt.toISOString(),
    invite: inviteOf(student, links),
  };
}

export function toDetail(
  student: Student,
  links: StudentLink[],
): StudentDetailDto {
  return {
    ...toSummary(student, links),
    activatedAt: student.activatedAt?.toISOString() ?? null,
    notes: student.notes,
  };
}
