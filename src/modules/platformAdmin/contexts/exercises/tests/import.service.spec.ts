import { describe, expect, it } from 'vitest';
import { ImportCatalogService } from '../import/import.service';
import { fakeCatalog, globalExercise } from './fakeCatalog';

const item = (key: string, values: object = {}) => ({
  key,
  name: key,
  muscleGroup: 'CHEST',
  category: 'MACHINE',
  ...values,
});

const existing = (key: string, values: object = {}) =>
  globalExercise({
    id: `id-${key}`,
    catalogKey: key,
    name: key,
    muscleGroup: 'CHEST' as never,
    category: 'MACHINE' as never,
    instructions: null,
    ...values,
  });

const CURATED = new Date('2027-01-01T00:00:00Z');

const setup = () => {
  const catalog = fakeCatalog({
    exercises: [
      existing('igual'),
      existing('antigo'),
      existing('editado', { curatedAt: CURATED }),
      existing('outro-nome', { name: 'Repetido' }),
    ],
    removedKeys: ['removido'],
  });
  return { ...catalog, service: new ImportCatalogService(catalog.repository) };
};

const FILE = [
  item('igual'),
  item('antigo', { instructions: 'Novo texto' }),
  item('editado', { instructions: 'Não entra' }),
  item('removido'),
  item('novo'),
  item('repetido', { name: 'REPETIDO' }),
];

describe('ImportCatalogService', () => {
  it('shows what would happen, saving nothing', async () => {
    const { service, writer } = setup();

    const plan = await service.preview(FILE);

    expect(plan.totals).toEqual({
      created: 2,
      updated: 1,
      unchanged: 1,
      skippedEdited: 1,
      skippedRemoved: 1,
    });
    expect(plan.created.map((e) => e.key)).toEqual(['novo', 'repetido']);
    expect(plan.updated.map((e) => e.key)).toEqual(['antigo']);
    expect(plan.skippedEdited.map((e) => e.key)).toEqual(['editado']);
    expect(plan.skippedRemoved.map((e) => e.key)).toEqual(['removido']);
    expect(plan.possibleDuplicates.map((e) => e.key)).toEqual(['repetido']);
    expect(writer.insert).not.toHaveBeenCalled();
  });

  it('writes what was shown and records the totals', async () => {
    const { service, writer } = setup();
    const { fingerprint, totals } = await service.preview(FILE);

    await expect(service.apply(FILE, fingerprint, 'admin')).resolves.toEqual({
      totals,
    });

    expect(writer.insert).toHaveBeenCalledTimes(2);
    expect(writer.update).toHaveBeenCalledWith(
      'id-antigo',
      expect.objectContaining({ instructions: 'Novo texto' }),
    );
    expect(writer.update.mock.calls[0][1]).not.toHaveProperty('mediaId');
    expect(writer.remove).not.toHaveBeenCalled();
    expect(writer.audit).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'catalog.imported', after: totals }),
    );
  });

  it('asks for a new preview when the result would differ', async () => {
    const { service, writer } = setup();

    await expect(
      service.apply(FILE, 'f'.repeat(64), 'admin'),
    ).rejects.toMatchObject({ errorCode: 'catalog_changed' });
    expect(writer.insert).not.toHaveBeenCalled();
  });

  it('refuses the whole file, naming the items', async () => {
    const { service } = setup();
    const refused = async (items: unknown[]) => {
      const refusal = await service.preview(items).catch((error) => error);
      expect(refusal.errorCode).toBe('catalog_invalid');
      return JSON.stringify(refusal.getResponse());
    };

    expect(await refused([item('b', { muscleGroup: 'NOPE' })])).toContain(
      'item 1 (b), muscleGroup',
    );
    expect(await refused([item('a'), item('a')])).toContain('item 2 (a)');
  });
});
