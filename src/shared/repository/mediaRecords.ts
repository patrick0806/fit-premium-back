import { inArray } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { exerciseMedia } from '@config/database/schema';
import type { MediaRecords } from '@shared/exercises/preview';
import type { Transaction } from './trainingPlanRows';

/**
 * The files of a whole list, in one query. The ids must come from rows the
 * caller may see.
 */
export async function loadMedia(
  executor: NodePgDatabase | Transaction,
  ids: (string | null)[],
): Promise<MediaRecords> {
  const wanted = [...new Set(ids.filter((id): id is string => Boolean(id)))];
  if (!wanted.length) return new Map();
  const rows = await executor
    .select()
    .from(exerciseMedia)
    .where(inArray(exerciseMedia.id, wanted));
  return new Map(rows.map((row) => [row.id, row]));
}
