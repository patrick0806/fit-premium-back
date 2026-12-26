import { createHash } from 'node:crypto';
import type { Exercise } from '@config/database/schema';
import type { CatalogEntry } from './catalog.schema';

export type GlobalExercise = Pick<
  Exercise,
  | 'id'
  | 'catalogKey'
  | 'name'
  | 'muscleGroup'
  | 'category'
  | 'instructions'
  | 'videoUrl'
  | 'curatedAt'
>;

export interface CatalogState {
  exercises: GlobalExercise[];
  removedKeys: string[];
}

export interface ImportedValues {
  name: string;
  muscleGroup: CatalogEntry['muscleGroup'];
  category: CatalogEntry['category'];
  instructions: string | null;
  videoUrl: string | null;
}

export interface ImportItem {
  key: string;
  name: string;
}

export interface ImportPlan {
  create: (ImportedValues & { catalogKey: string })[];
  update: (ImportedValues & { id: string; catalogKey: string })[];
  unchanged: ImportItem[];
  skippedEdited: ImportItem[];
  skippedRemoved: ImportItem[];
  /** New items whose name another global exercise already has. */
  possibleDuplicates: ImportItem[];
  /** Changes when confirming would not do what was shown. */
  fingerprint: string;
}

const valuesOf = (entry: CatalogEntry): ImportedValues => ({
  name: entry.name,
  muscleGroup: entry.muscleGroup,
  category: entry.category,
  instructions: entry.instructions || null,
  videoUrl: entry.videoUrl || null,
});

const FIELDS = [
  'name',
  'muscleGroup',
  'category',
  'instructions',
  'videoUrl',
] as const;

/** Names compared without case and accents. */
export const foldName = (name: string) =>
  name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

/**
 * What an import would do: creates what is new, updates what no administrator
 * touched, and never brings back or removes anything.
 */
export function planImport(
  entries: CatalogEntry[],
  { exercises, removedKeys }: CatalogState,
): ImportPlan {
  const byKey = new Map(exercises.map((e) => [e.catalogKey, e]));
  const names = new Set(exercises.map((e) => foldName(e.name)));
  const removed = new Set(removedKeys);
  const plan: Omit<ImportPlan, 'fingerprint'> = {
    create: [],
    update: [],
    unchanged: [],
    skippedEdited: [],
    skippedRemoved: [],
    possibleDuplicates: [],
  };

  for (const entry of entries) {
    const item = { key: entry.key, name: entry.name };
    const values = valuesOf(entry);
    const current = byKey.get(entry.key);
    if (!current) {
      if (removed.has(entry.key)) {
        plan.skippedRemoved.push(item);
        continue;
      }
      if (names.has(foldName(entry.name))) plan.possibleDuplicates.push(item);
      plan.create.push({ ...values, catalogKey: entry.key });
    } else if (FIELDS.every((field) => current[field] === values[field])) {
      plan.unchanged.push(item);
    } else if (current.curatedAt) {
      plan.skippedEdited.push(item);
    } else {
      plan.update.push({ ...values, id: current.id, catalogKey: entry.key });
    }
  }

  const fingerprint = createHash('sha256')
    .update(JSON.stringify(plan))
    .digest('hex');
  return { ...plan, fingerprint };
}

export const totalsOf = (plan: ImportPlan) => ({
  created: plan.create.length,
  updated: plan.update.length,
  unchanged: plan.unchanged.length,
  skippedEdited: plan.skippedEdited.length,
  skippedRemoved: plan.skippedRemoved.length,
});
export type ImportTotals = ReturnType<typeof totalsOf>;
