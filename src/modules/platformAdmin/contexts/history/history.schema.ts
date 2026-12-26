import { z } from 'zod';

export const historySchema = z.object({
  page: z.coerce.number().int().positive().max(100_000).default(1),
  pageSize: z.coerce.number().int().positive().max(100).default(10),
});
export type HistoryDto = z.infer<typeof historySchema>;
