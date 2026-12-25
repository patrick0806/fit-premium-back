import { z } from 'zod';

export const currentOrganizationResponse = z.object({
  id: z.uuid().describe('Organization identifier.'),
  name: z.string().describe('Organization name.'),
  cnpj: z.string().nullable().describe('CNPJ without mask.'),
  studentAccessAddress: z
    .url()
    .describe('Where the students sign in. It never changes.'),
});
export type CurrentOrganizationResponseDto = z.infer<typeof currentOrganizationResponse>;
