import { z } from 'zod';
import { LegalDocument } from '@config/database/schema';

export const legalVersionSchema = z.object({
  document: z.enum(LegalDocument),
  version: z.string().min(1).max(32),
});

export const pendingDocumentsSchema = z
  .array(legalVersionSchema)
  .describe('Current versions the person has not accepted yet.');

export const acceptDocumentsSchema = z.object({
  documents: z.array(legalVersionSchema).min(1).max(2),
});
export type AcceptDocumentsDto = z.infer<typeof acceptDocumentsSchema>;
