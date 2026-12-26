import { z } from 'zod';
import { pendingDocumentsSchema } from '@shared/legal/legal.schema';

export const meResponse = z.object({
  id: z.uuid().describe('Account identifier.'),
  name: z.string().describe("Person's name."),
  email: z.email().describe('Login email.'),
  emailVerified: z.boolean().describe('Whether the email was confirmed.'),
  phoneNumber: z.string().nullable().describe('Area code and number, digits only.'),
  cref: z.string().nullable().describe('CREF without mask, such as 094821GSP.'),
  pendingDocuments: pendingDocumentsSchema,
});
export type MeResponseDto = z.infer<typeof meResponse>;
