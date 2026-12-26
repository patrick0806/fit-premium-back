import { drizzle } from 'drizzle-orm/node-postgres';
import type { Client } from 'pg';
import { applyImport } from '@shared/exercises/applyImport';
import { parseCatalog } from '@shared/exercises/catalog.schema';
import {
  planImport,
  totalsOf,
  type ImportTotals,
} from '@shared/exercises/importPlan';
import { CatalogExercisesRepository } from '@shared/repository/catalogExercises.repository';
import { PlatformAuditRepository } from '@shared/repository/platformAudit.repository';

export type SyncTotals = ImportTotals;

/**
 * The initial load of an environment from the file, by the same rules of the
 * import of the administrator: nothing edited or removed there is touched.
 */
export async function syncCatalog(
  client: Client,
  file: unknown,
  { dryRun = false } = {},
): Promise<SyncTotals> {
  const entries = parseCatalog(file);
  const db = drizzle({ client });
  const repository = new CatalogExercisesRepository(
    db,
    new PlatformAuditRepository(db),
  );
  return repository.withLock(
    async (writer) => {
      const plan = planImport(entries, await writer.state());
      await applyImport(writer, plan);
      const totals = totalsOf(plan);
      if (totals.created || totals.updated) {
        await writer.audit({
          actorOrigin: 'operator',
          action: 'catalog.imported',
          after: totals,
        });
      }
      return totals;
    },
    { dryRun },
  );
}
