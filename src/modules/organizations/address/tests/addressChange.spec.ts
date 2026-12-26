import { describe, expect, it, vi } from 'vitest';
import type { OrganizationAddressRepository } from '../addressChange.repository';
import { OrganizationAddressService } from '../addressChange.service';
import { runAddressChange } from '../command';

const ID = '00000000-0000-4000-8000-000000000001';

function setup({
  summary = { slug: 'ana', activeStudents: 2, openLinks: 1 } as object | null,
  taken = false,
  outcome = 'changed',
} = {}) {
  const repository = {
    summarize: vi.fn().mockResolvedValue(summary),
    isTaken: vi.fn().mockResolvedValue(taken),
    change: vi.fn().mockResolvedValue(outcome),
  };
  const service = new OrganizationAddressService(
    repository as unknown as OrganizationAddressRepository,
    'https://app.test/',
  );
  const lines: string[] = [];
  const run = (...args: string[]) =>
    runAddressChange(args, service, (line) => lines.push(line));
  return { repository, service, lines, run };
}

describe('organization:slug', () => {
  it('only shows the impact without confirmation', async () => {
    const { run, lines, repository } = setup();

    await run(ID, 'ana-forte');

    expect(repository.change).not.toHaveBeenCalled();
    const output = lines.join('\n');
    expect(output).toContain('https://app.test/p/ana/aluno');
    expect(output).toContain('https://app.test/p/ana-forte/aluno');
    expect(output).toContain('active students: 2, open links: 1.');
    expect(output).toContain('stops working');
    expect(output).toContain('--confirm ana');
  });

  it('changes with the current address confirmed', async () => {
    const { run, repository } = setup();

    await run('--', ID, 'ana-forte', '--confirm', 'ana');

    expect(repository.change).toHaveBeenCalledWith(
      ID,
      'ana',
      'ana-forte',
      expect.any(Date),
    );
  });

  it.each([
    ['an invalid address', [ID, 'Ana Forte'], {}],
    ['a reserved address', [ID, 'admin'], {}],
    ['an address in use', [ID, 'bia'], { taken: true }],
    ['the same address', [ID, 'ana'], {}],
    ['an unknown organization', [ID, 'bia'], { summary: null }],
    ['an invalid id', ['x', 'bia'], {}],
    ['the same address confirmed', [ID, 'ana', '--confirm', 'ana'], {}],
    ['a wrong current one', [ID, 'bia', '--confirm', 'x'], { outcome: 'current_mismatch' }],
    ['one taken in between', [ID, 'bia', '--confirm', 'ana'], { outcome: 'taken' }],
    ['a missing argument', [ID], {}],
    ['an unknown option', [ID, 'bia', '--force'], {}],
  ])('refuses %s', async (_case, args, state) => {
    const { run } = setup(state);

    await expect(run(...args)).rejects.toThrow(Error);
  });
});
