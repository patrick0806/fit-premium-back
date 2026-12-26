import type { CatalogWriter } from '@shared/repository/catalogExercises.repository';
import type { ImportPlan } from './importPlan';

/** Writes what the plan says. Files already sent are never touched. */
export async function applyImport(writer: CatalogWriter, plan: ImportPlan) {
  for (const values of plan.create) await writer.insert(values);
  for (const { id, ...values } of plan.update) await writer.update(id, values);
}
