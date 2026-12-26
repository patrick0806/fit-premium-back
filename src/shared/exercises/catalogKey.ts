import { foldName } from './importPlan';

/**
 * The key of an exercise created in the admin area, from its name, so that the
 * same one in a file is recognized.
 */
export function catalogKeyFor(name: string, taken: Iterable<string | null>) {
  const used = new Set(taken);
  const base =
    foldName(name)
      .replace(/[^a-z0-9]+/g, '-')
      .slice(0, 70)
      .replace(/^-+|-+$/g, '') || 'exercicio';
  let key = base;
  for (let n = 2; used.has(key); n += 1) key = `${base}-${n}`;
  return key;
}
