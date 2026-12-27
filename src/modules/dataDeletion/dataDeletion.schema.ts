import { z } from 'zod';

const password = z.string().min(1).max(128).describe('The current password.');

export const passwordConfirmationSchema = z.object({
  currentPassword: password,
});
export type PasswordConfirmationDto = z.infer<
  typeof passwordConfirmationSchema
>;

export const scheduleDeletionSchema = z.object({
  currentPassword: password,
  organizationName: z
    .string()
    .max(120)
    .describe('The exact name of the organization.'),
});
export type ScheduleDeletionDto = z.infer<typeof scheduleDeletionSchema>;

export const deletionStatusResponse = z.object({
  scheduledFor: z.iso
    .datetime()
    .nullable()
    .describe('When the organization is erased; `null` when not asked.'),
});
export type DeletionStatusDto = z.infer<typeof deletionStatusResponse>;

export const deletionPreviewResponse = z.object({
  name: z.string(),
  students: z.number().int(),
  sessions: z.number().int(),
  files: z.number().int(),
});

/** The content is described in `privacidade-e-dados.md`. */
export const dataExportResponse = z.looseObject({
  generatedAt: z.iso.datetime(),
  id: z.uuid(),
});
