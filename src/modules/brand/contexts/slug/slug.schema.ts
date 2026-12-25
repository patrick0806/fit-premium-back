import { z } from 'zod';
import { slugSchema } from '@shared/brand/slug';

export const setSlugSchema = z.object({ slug: slugSchema });
export type SetSlugDto = z.infer<typeof setSlugSchema>;
