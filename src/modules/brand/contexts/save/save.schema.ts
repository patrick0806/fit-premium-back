import { z } from 'zod';
import { PageTemplate } from '@config/database/schema';
import { pageContentSchema } from '@shared/brand/pageContent.schema';
import { isPlainLine, isVisible } from '@shared/validation/text';

const color = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/, 'Color must be #RRGGBB')
  .transform((value) => value.toUpperCase());

/** The whole screen at once: it has a single save button. */
export const saveBrandSchema = z.object({
  brand: z.object({
    name: z
      .string()
      .trim()
      .min(2)
      .max(120)
      .refine(
        (value) => isPlainLine(value) && isVisible(value),
        'Invalid text',
      ),
    logoImageId: z.uuid().nullable(),
    primaryColor: color,
    secondaryColor: color,
  }),
  template: z.enum(PageTemplate),
  content: pageContentSchema,
});
export type SaveBrandDto = z.infer<typeof saveBrandSchema>;
