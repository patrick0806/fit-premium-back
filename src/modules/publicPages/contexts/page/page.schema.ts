import { z } from 'zod';
import { PageTemplate } from '@config/database/schema';
import { brandIdentitySchema } from '@shared/brand/brandIdentity';
import { pageContentSchema } from '@shared/brand/pageContent.schema';

export const publicPageResponse = z.object({
  brand: brandIdentitySchema,
  template: z.enum(PageTemplate),
  content: pageContentSchema,
});
export type PublicPageDto = z.infer<typeof publicPageResponse>;
