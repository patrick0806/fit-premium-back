import { z } from 'zod';
import { organizationSummary } from '@shared/platformAdmin/organizationView';

const count = z.number().int().nonnegative();

/** Of students, only counts: this shape has no field for one. */
export const organizationDetailResponse = organizationSummary
  .omit({ ownerName: true, emailVerified: true })
  .extend({
    cnpj: z.string().nullable(),
    owner: z.object({
      name: z.string(),
      email: z.string(),
      phoneNumber: z.string().nullable(),
      emailVerified: z.boolean(),
    }),
    trialEndsAt: z.iso.datetime(),
    priceCents: count.nullable(),
    students: z.object({ active: count, pending: count, suspended: count }),
  });
export type OrganizationDetailDto = z.infer<typeof organizationDetailResponse>;
