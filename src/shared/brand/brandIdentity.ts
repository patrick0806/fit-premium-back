import { z } from 'zod';
import type { Brand } from '@config/database/schema';

export const DEFAULT_COLORS = {
  primaryColor: '#F97316',
  secondaryColor: '#18181B',
} as const;

const colorSchema = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/, 'Color must be #RRGGBB');

/**
 * The brand apart from the page content: what the public page and the future
 * student area show.
 */
export const brandIdentitySchema = z.object({
  name: z.string().describe('Brand name.'),
  logoImageId: z
    .uuid()
    .nullable()
    .describe('Logo, served by `/public/images/:id`.'),
  primaryColor: colorSchema,
  secondaryColor: colorSchema,
});
export type BrandIdentity = z.infer<typeof brandIdentitySchema>;

/** Until the first edition, the name of the organization and the default colors. */
export function toBrandIdentity(
  brand: Brand | null,
  organizationName: string,
): BrandIdentity {
  return {
    name: brand?.name ?? organizationName,
    logoImageId: brand?.logoImageId ?? null,
    primaryColor: brand?.primaryColor ?? DEFAULT_COLORS.primaryColor,
    secondaryColor: brand?.secondaryColor ?? DEFAULT_COLORS.secondaryColor,
  };
}
