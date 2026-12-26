import { InMemoryDisk } from '@nestjs/storage';
import { describe, expect, it, vi } from 'vitest';
import { runOrganizationDeletion, USAGE } from '../command';
import { OrganizationDeletionService } from '../organizationDeletion.service';

const ID = '11111111-1111-4111-8111-111111111111';
const OTHER = '22222222-2222-4222-8222-222222222222';

async function setup({ removal = 'removed', exists = true } = {}) {
  const disk = new InMemoryDisk();
  await disk.put(`organizations/${ID}/brand/a.webp`, 'a');
  await disk.put(`uploads/${ID}/b`, 'b');
  await disk.put(`organizations/${OTHER}/brand/c.webp`, 'c');
  const repository = {
    summarize: vi
      .fn()
      .mockResolvedValue(
        exists ? { name: 'Ana Personal', students: 2, sessions: 3 } : null,
      ),
    remove: vi.fn().mockResolvedValue(removal),
  };
  const service = new OrganizationDeletionService(repository as never, disk);
  const lines: string[] = [];
  const run = (...args: string[]) =>
    runOrganizationDeletion(args, service, (line) => lines.push(line));
  const keys = async () => (await disk.list()).entries.map((e) => e.key);
  return { disk, repository, run, lines, keys };
}

describe('organization deletion', () => {
  it('only shows what would be erased', async () => {
    const { repository, run, lines, keys } = await setup();

    await run(ID);

    expect(lines.join('\n')).toContain('"Ana Personal"');
    expect(lines.join('\n')).toContain(
      'students: 2, training sessions: 3, files: 2.',
    );
    expect(repository.remove).not.toHaveBeenCalled();
    expect(await keys()).toHaveLength(3);
  });

  it('erases the database and then the files of that organization', async () => {
    const { repository, run, keys } = await setup();

    await run('--', ID, '--confirm', 'Ana Personal');

    expect(repository.remove).toHaveBeenCalledWith(ID, 'Ana Personal');
    expect(await keys()).toEqual([`organizations/${OTHER}/brand/c.webp`]);
  });

  it.each(['name_mismatch', 'not_found'])(
    'keeps the files when the database answers %s',
    async (removal) => {
      const { run, keys } = await setup({ removal });

      await expect(run(ID, '--confirm', 'x')).rejects.toThrow(
        removal === 'not_found' ? /not found/ : /does not match/,
      );
      expect(await keys()).toHaveLength(3);
    },
  );

  it('fails on a storage error and finishes when repeated', async () => {
    const { disk, run, keys } = await setup({ exists: false });
    const failing = vi
      .spyOn(disk, 'delete')
      .mockRejectedValueOnce(new Error('storage down'));

    await expect(run(ID, '--files-only')).rejects.toThrow('storage down');
    expect(await keys()).toHaveLength(3);

    await run(ID, '--files-only');
    expect(failing).toHaveBeenCalledTimes(2);
    expect(await keys()).toHaveLength(1);
  });

  it('refuses --files-only while the organization exists', async () => {
    const { run, keys } = await setup();

    await expect(run(ID, '--files-only')).rejects.toThrow(/still exists/);
    expect(await keys()).toHaveLength(3);
  });

  it('says when there is nothing to preview', async () => {
    const { run } = await setup({ exists: false });

    await expect(run(ID)).rejects.toThrow('Organization not found.');
  });

  it.each(['', 'organizations', '../x', `${ID}/brand`])(
    'refuses the id "%s"',
    async (id) => {
      const { run, keys } = await setup({ exists: false });

      await expect(run(id, '--files-only')).rejects.toThrow();
      expect(await keys()).toHaveLength(3);
    },
  );

  it.each([
    [ID, '--confirm'],
    [ID, '--files-only', 'x'],
    [ID, '--force'],
    [ID, '--confirm', 'a', 'b'],
  ])('refuses the arguments %s %s', async (...args) => {
    const { repository, run } = await setup();

    await expect(run(...args)).rejects.toThrow(USAGE);
    expect(repository.remove).not.toHaveBeenCalled();
  });
});
