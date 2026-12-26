import { z } from 'zod';
import { listExercisesSchema } from '@shared/exercises/list.schema';

export const listCatalogSchema = listExercisesSchema.omit({ scope: true });
export type ListCatalogDto = z.infer<typeof listCatalogSchema>;

/** The items are validated one by one, to name each problem. */
export const importPreviewSchema = z.object({
  items: z.array(z.unknown()).min(1).max(2000),
});
export type ImportPreviewDto = z.infer<typeof importPreviewSchema>;

export const importSchema = importPreviewSchema.extend({
  fingerprint: z.string().length(64),
});
export type ImportDto = z.infer<typeof importSchema>;

const totals = z.object({
  created: z.number().int(),
  updated: z.number().int(),
  unchanged: z.number().int(),
  skippedEdited: z.number().int(),
  skippedRemoved: z.number().int(),
});
const items = z.array(z.object({ key: z.string(), name: z.string() }));

export const importPreviewResponse = z.object({
  fingerprint: z.string(),
  totals,
  created: items,
  updated: items,
  skippedEdited: items,
  skippedRemoved: items,
  possibleDuplicates: items,
});
export const importResponse = z.object({ totals });
