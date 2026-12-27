import { describe, expect, it, vi } from 'vitest';
import { runAccessRecordsExport, USAGE } from '../command';

const ID = '11111111-1111-4111-8111-111111111111';
const VALID = {
  account: ID,
  from: '2026-07-01T00:00:00-03:00',
  to: '2026-08-01T00:00:00Z',
  by: 'Ada Operadora',
  reason: 'processo 0001',
  out: 'a.json',
};
const argsOf = (options: Record<string, string | undefined>) =>
  Object.entries(options).flatMap(([name, value]) =>
    value === undefined ? [] : [`--${name}`, value],
  );

function build(records: object[] = []) {
  const read = vi.fn().mockResolvedValue(records);
  const write = vi.fn().mockResolvedValue(undefined);
  const lines: string[] = [];
  const run = (options: Record<string, string | undefined>) =>
    runAccessRecordsExport(argsOf(options), { read }, write, (line) =>
      lines.push(line),
    );
  return { read, write, lines, run };
}

describe('access-records:export', () => {
  it('writes the file and prints only the quantity', async () => {
    const { read, write, lines, run } = build([
      { occurredAt: new Date('2026-07-11T00:30:00Z'), ip: '203.0.113.10' },
    ]);

    await run(VALID);

    expect(read).toHaveBeenCalledWith({
      filter: 'account',
      target: ID,
      from: new Date('2026-07-01T03:00:00Z'),
      to: new Date('2026-08-01T00:00:00Z'),
      responsible: 'Ada Operadora',
      reason: 'processo 0001',
    });
    const [path, content] = write.mock.calls[0];
    expect(path).toBe('a.json');
    expect(JSON.parse(content).records).toEqual([
      { occurredAt: '2026-07-11T00:30:00.000Z', ip: '203.0.113.10' },
    ]);
    expect(lines.join()).toContain('Records: 1');
    expect(lines.join()).not.toMatch(/203\.0|1111/);
  });

  it('looks for an address the way it is stored', async () => {
    const { read, run } = build();

    await run({ ...VALID, account: undefined, ip: '::ffff:203.0.113.10' });

    expect(read).toHaveBeenCalledWith(
      expect.objectContaining({ filter: 'ip', target: '203.0.113.10' }),
    );
  });

  it.each<[string, Record<string, string | undefined>]>([
    ['no target', { account: undefined }],
    ['two targets', { ip: '203.0.113.10' }],
    ['invalid account', { account: `student:${ID}` }],
    ['invalid address', { account: undefined, ip: '203.0.113.0/24' }],
    ['no start', { from: undefined }],
    ['start without offset', { from: '2026-07-01T00:00:00' }],
    ['end without offset', { to: '2026-08-01' }],
    ['end before the start', { to: '2026-06-01T00:00:00Z' }],
    ['nobody responsible', { by: undefined }],
    ['blank responsible', { by: '   ' }],
    ['e-mail as responsible', { by: 'ada@example.com' }],
    ['no reason', { reason: undefined }],
    ['the target in the reason', { reason: `pedido de ${ID}` }],
    ['no file', { out: undefined }],
    ['unknown option', { other: 'x' }],
  ])('refuses %s before reading', async (_, change) => {
    const { read, write, run } = build();

    await expect(run({ ...VALID, ...change })).rejects.toThrow(USAGE);
    expect(read).not.toHaveBeenCalled();
    expect(write).not.toHaveBeenCalled();
  });

  it('keeps an existing file and passes on other failures', async () => {
    const { write, run } = build();
    write.mockRejectedValueOnce(
      Object.assign(new Error('exists'), { code: 'EEXIST' }),
    );
    await expect(run(VALID)).rejects.toThrow('already exists');

    write.mockRejectedValueOnce(new Error('disk full'));
    await expect(run(VALID)).rejects.toThrow('disk full');
  });
});
