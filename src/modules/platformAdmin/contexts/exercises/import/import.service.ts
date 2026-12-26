import { Injectable } from '@nestjs/common';
import { applyImport } from '@shared/exercises/applyImport';
import { readCatalog } from '@shared/exercises/catalog.schema';
import {
  catalogChanged,
  catalogInvalid,
} from '@shared/exercises/catalogErrors';
import {
  planImport,
  totalsOf,
  type ImportItem,
  type ImportPlan,
} from '@shared/exercises/importPlan';
import { CatalogExercisesRepository } from '@shared/repository';

const MAX_PROBLEMS = 50;

const entriesOf = (items: unknown[]) => {
  const result = readCatalog(items);
  if (result.entries) return result.entries;
  throw catalogInvalid(result.problems.slice(0, MAX_PROBLEMS));
};

const named = (rows: { catalogKey: string; name: string }[]): ImportItem[] =>
  rows.map(({ catalogKey, name }) => ({ key: catalogKey, name }));

const view = (plan: ImportPlan) => ({
  fingerprint: plan.fingerprint,
  totals: totalsOf(plan),
  created: named(plan.create),
  updated: named(plan.update),
  skippedEdited: plan.skippedEdited,
  skippedRemoved: plan.skippedRemoved,
  possibleDuplicates: plan.possibleDuplicates,
});

/** The preview and the confirmation decide by the same planner. */
@Injectable()
export class ImportCatalogService {
  constructor(private readonly catalog: CatalogExercisesRepository) {}

  async preview(items: unknown[]) {
    const entries = entriesOf(items);
    return view(planImport(entries, await this.catalog.state()));
  }

  apply(items: unknown[], fingerprint: string, actorUserId: string) {
    const entries = entriesOf(items);
    return this.catalog.withLock(async (writer) => {
      const plan = planImport(entries, await writer.state());
      if (plan.fingerprint !== fingerprint) throw catalogChanged();
      await applyImport(writer, plan);
      const totals = totalsOf(plan);
      await writer.audit({
        actorUserId,
        actorOrigin: 'admin',
        action: 'catalog.imported',
        after: totals,
      });
      return { totals };
    });
  }
}
