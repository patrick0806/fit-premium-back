import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { exportOrganization } from './organizationExport';
import { exportStudent } from './studentExport';

export const USAGE =
  'Usage: pnpm run privacy:export (--student <id> | --organization <id>) --out <file>';

/** A refusal the operator can act on; no file was written. */
export class ExportRefused extends Error {}

export type WriteNewFile = (path: string, content: string) => Promise<void>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function parse(args: string[]) {
  const given = args.filter((arg) => arg !== '--');
  const [kind, id, flag, out, ...rest] = given;
  const valid =
    (kind === '--student' || kind === '--organization') &&
    flag === '--out' &&
    out &&
    !rest.length;
  if (!valid) throw new ExportRefused(USAGE);
  if (!UUID.test(id)) throw new ExportRefused('Invalid id.');
  return { kind, id, out };
}

/**
 * Read only. The terminal gets quantities: the data goes to the file and
 * nowhere else. `write` must refuse an existing file.
 */
export async function runPrivacyExport(
  args: string[],
  db: NodePgDatabase,
  write: WriteNewFile,
  print: (line: string) => void,
): Promise<void> {
  const { kind, id, out } = parse(args);
  const data =
    kind === '--student'
      ? await exportStudent(db, id)
      : await exportOrganization(db, id);
  if (!data) throw new ExportRefused('Not found. No file was written.');

  const content = { generatedAt: new Date(), id, ...data };
  try {
    await write(out, `${JSON.stringify(content, null, 2)}\n`);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
    throw new ExportRefused('The file already exists. Nothing was written.');
  }
  const lists = Object.entries(data)
    .filter(([, value]) => Array.isArray(value))
    .map(([name, value]) => `${name}: ${(value as unknown[]).length}`);
  print(`File written. ${lists.join(', ')}.`);
}
