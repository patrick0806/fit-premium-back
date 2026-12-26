import { z } from 'zod';
import { PageTemplate } from '@config/database/schema';
import {
  brandIdentitySchema,
  toBrandIdentity,
} from '@shared/brand/brandIdentity';
import { pageContentSchema } from '@shared/brand/pageContent.schema';
import { missingRequirements } from '@shared/brand/pageRules';
import type { BrandRecords } from '@shared/repository/brands.repository';

export const pageViewResponse = z.object({
  brand: brandIdentitySchema,
  template: z.enum(PageTemplate),
  content: pageContentSchema,
  slug: z.string().describe('Fixed address under `/p/`.'),
  published: z.boolean(),
  missing: z
    .array(z.enum(['name', 'logo', 'whatsapp', 'description']))
    .describe('What still has to be filled in to publish.'),
});
export type PageViewDto = z.infer<typeof pageViewResponse>;

/** What the owner sees. Before the first write, everything has its default. */
export function toPageView({
  organizationName,
  organizationSlug,
  brand,
  page,
}: BrandRecords): PageViewDto {
  const identity = toBrandIdentity(brand, organizationName);
  const content = pageContentSchema.parse(page?.content ?? {});
  return {
    brand: identity,
    template: page?.template ?? PageTemplate.MODERN,
    content,
    slug: organizationSlug,
    published: Boolean(page?.publishedAt),
    missing: missingRequirements({ ...identity, content }),
  };
}
