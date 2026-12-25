import type { ClientBase } from 'pg';
import { parseCatalog, type CatalogEntry } from './catalog.schema';

export interface SyncTotals {
  created: number;
  updated: number;
  removed: number;
}

const values = (entry: CatalogEntry) => [
  entry.key,
  entry.name,
  entry.muscleGroup,
  entry.category,
  entry.instructions || null,
  entry.videoUrl || null,
];

/**
 * Makes the global exercises with a key match the file, all or nothing. Those
 * without a key and the ones of the organizations are never touched.
 */
export async function syncCatalog(
  client: ClientBase,
  file: unknown,
  { dryRun = false } = {},
): Promise<SyncTotals> {
  const entries = parseCatalog(file);
  await client.query('BEGIN');
  try {
    // Two runs at once would both try to create the same keys.
    await client.query(
      `SELECT pg_advisory_xact_lock(hashtext('premiumfit:catalog'))`,
    );
    let created = 0;
    let updated = 0;
    for (const entry of entries) {
      // `xmax` is zero only for a row just inserted.
      const { rows } = await client.query<{ created: boolean }>(
        `INSERT INTO exercises
           (catalog_key, name, muscle_group, category, instructions, video_url)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (catalog_key) DO UPDATE SET
           name = EXCLUDED.name,
           muscle_group = EXCLUDED.muscle_group,
           category = EXCLUDED.category,
           instructions = EXCLUDED.instructions,
           video_url = EXCLUDED.video_url,
           updated_at = now()
         WHERE (exercises.name, exercises.muscle_group, exercises.category,
                exercises.instructions, exercises.video_url)
           IS DISTINCT FROM
               (EXCLUDED.name, EXCLUDED.muscle_group, EXCLUDED.category,
                EXCLUDED.instructions, EXCLUDED.video_url)
         RETURNING (xmax = 0) AS created`,
        values(entry),
      );
      if (rows[0]?.created) created += 1;
      else if (rows[0]) updated += 1;
    }
    const removed = await client.query(
      `DELETE FROM exercises
       WHERE organization_id IS NULL
         AND catalog_key IS NOT NULL
         AND NOT (catalog_key = ANY($1))`,
      [entries.map((entry) => entry.key)],
    );
    await client.query(dryRun ? 'ROLLBACK' : 'COMMIT');
    return { created, updated, removed: removed.rowCount ?? 0 };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  }
}
