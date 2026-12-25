import { z } from 'zod';

export const currentOrganizationResponse = z.object({
  id: z.uuid().describe('Organization identifier.'),
  name: z.string().describe('Organization name.'),
  cnpj: z.string().nullable().describe('CNPJ without mask.'),
});
export type CurrentOrganizationResponseDto = z.infer<typeof currentOrganizationResponse>;
