import { z } from 'zod';
import { PageTemplate } from '@config/database/schema';
import {
  brandIdentitySchema,
  toBrandIdentity,
} from '@shared/brand/brandIdentity';
import { pageContentSchema } from '@shared/brand/pageContent.schema';
import { missingRequirements } from '@shared/brand/pageRules';
import { suggestSlug } from '@shared/brand/slug';
import type { BrandRecords } from '@shared/repository/brands.repository';

export const pageViewResponse = z.object({
  brand: brandIdentitySchema,
  template: z.enum(PageTemplate),
  content: pageContentSchema,
  slug: z.string().nullable().describe('Address under `/p/`.'),
  suggestedSlug: z.string().describe('From the brand name. May be empty.'),
  published: z.boolean(),
  missing: z
    .array(z.enum(['slug', 'name', 'logo', 'whatsapp', 'description']))
    .describe('What still has to be filled in to publish.'),
});
export type PageViewDto = z.infer<typeof pageViewResponse>;

/** What the owner sees. Before the first write, everything has its default. */
export function toPageView({
  organizationName,
  brand,
  page,
}: BrandRecords): PageViewDto {
  const identity = toBrandIdentity(brand, organizationName);
  const content = pageContentSchema.parse(page?.content ?? {});
  const slug = page?.slug ?? null;
  return {
    brand: identity,
    template: page?.template ?? PageTemplate.MODERN,
    content,
    slug,
    suggestedSlug: suggestSlug(identity.name),
    published: Boolean(page?.publishedAt),
    missing: missingRequirements({ ...identity, slug, content }),
  };
}
