import { isIP } from 'node:net';
import { parseArgs } from 'node:util';
import { z } from 'zod';
import { normalizeIp } from '../accessOrigin';
import type {
  AccessRecordsExportRepository,
  AccessRecordsRequest,
} from './accessRecordsExport.repository';

export const USAGE = `Usage: pnpm run access-records:export (--account <id> | --ip <address>)
  --from <instant> --to <instant> --by "<who reads>" --reason "<lawsuit or request number>" --out <file>
Instants need the offset, such as 2026-07-01T00:00:00-03:00. The end is not included.`;

/** A refusal the operator can act on; no file was written. */
export class ExportRefused extends Error {}

export type WriteNewFile = (path: string, content: string) => Promise<void>;

const instant = z.iso.datetime({ offset: true }).transform((v) => new Date(v));
/** Kept in the audit, which never expires: no e-mail in it. */
const note = z
  .string()
  .trim()
  .min(3)
  .max(200)
  .regex(/^[^@]*$/);
const argumentsSchema = z
  .object({
    account: z.uuid().optional(),
    ip: z
      .string()
      .transform(normalizeIp)
      .refine((value) => isIP(value) !== 0)
      .optional(),
    from: instant,
    to: instant,
    by: note,
    reason: note,
    out: z.string().min(1),
  })
  .refine(({ account, ip }) => (account === undefined) !== (ip === undefined))
  .refine(({ from, to }) => from < to)
  // The audit does not say whose records were read.
  .refine(({ account, ip, by, reason }) => {
    const target = (account ?? ip)?.toLowerCase();
    return !target || !`${by} ${reason}`.toLowerCase().includes(target);
  });

const text = { type: 'string' } as const;

function read(args: string[]): Record<string, unknown> {
  try {
    return parseArgs({
      args: args.filter((arg) => arg !== '--'),
      options: {
        account: text,
        ip: text,
        from: text,
        to: text,
        by: text,
        reason: text,
        out: text,
      },
    }).values;
  } catch {
    throw new ExportRefused(USAGE);
  }
}

function parse(args: string[]): AccessRecordsRequest & { out: string } {
  const { data, error } = argumentsSchema.safeParse(read(args));
  if (error) {
    // Only the names: the values may be personal.
    const names = [...new Set(error.issues.map((issue) => issue.path[0]))];
    const invalid = names.filter((name) => name !== undefined).join(', ');
    throw new ExportRefused(
      invalid ? `Missing or invalid: ${invalid}.\n${USAGE}` : USAGE,
    );
  }
  return {
    filter: data.ip === undefined ? 'account' : 'ip',
    target: (data.ip ?? data.account)!,
    from: data.from,
    to: data.to,
    responsible: data.by,
    reason: data.reason,
    out: data.out,
  };
}

/**
 * Changes no record. The terminal gets the quantity: the data goes to the file
 * and nowhere else. `write` must refuse an existing file.
 */
export async function runAccessRecordsExport(
  args: string[],
  repository: Pick<AccessRecordsExportRepository, 'read'>,
  write: WriteNewFile,
  print: (line: string) => void,
): Promise<void> {
  const { out, ...request } = parse(args);
  const records = await repository.read(request);
  const content = {
    generatedAt: new Date(),
    from: request.from,
    to: request.to,
    records,
  };
  try {
    await write(out, `${JSON.stringify(content, null, 2)}\n`);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
    throw new ExportRefused('The file already exists. Nothing was written.');
  }
  print(`File written. Records: ${records.length}. The reading was audited.`);
}
