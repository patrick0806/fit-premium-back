import { z } from 'zod';

export const currentOrganizationResponse = z.object({
  id: z.uuid().describe('Organization identifier.'),
  name: z.string().describe('Organization name.'),
  cnpj: z.string().nullable().describe('CNPJ without mask.'),
  studentAccessAddress: z
    .url()
    .describe('Where the students sign in.'),
  studentAddressChangedAt: z.iso
    .datetime()
    .nullable()
    .describe('Set while the owner has to send the new address again.'),
  deletionScheduledFor: z.iso
    .datetime()
    .nullable()
    .describe('When the organization is erased, if the owner asked.'),
});
export type CurrentOrganizationResponseDto = z.infer<typeof currentOrganizationResponse>;
