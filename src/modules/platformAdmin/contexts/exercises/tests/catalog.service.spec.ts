import { noPreviews } from '@shared/exercises/tests/fakeSigner';
import { describe, expect, it, vi } from 'vitest';
import { dto, media } from '@modules/exercises/contexts/tests/fakeExercises';
import { CreateCatalogExerciseService } from '../create/create.service';
import { DeleteCatalogExerciseService } from '../delete/delete.service';
import { GetCatalogExerciseService } from '../get/get.service';
import { ListCatalogService } from '../list/list.service';
import { UpdateCatalogExerciseService } from '../update/update.service';
import { fakeCatalog, globalExercise } from './fakeCatalog';

describe('ListCatalogService', () => {
  it('pages the global exercises, telling which have media', async () => {
    const { mocks, repository } = fakeCatalog();
    mocks.list.mockResolvedValue({
      rows: [globalExercise({ videoUrl: 'https://a.test' }), globalExercise()],
      total: 21,
    });

    const page = await new ListCatalogService(repository, noPreviews).execute({
      search: '',
      page: 1,
      pageSize: 20,
    });

    expect(mocks.list).toHaveBeenCalledWith({
      search: undefined,
      page: 1,
      pageSize: 20,
    });
    expect(page.totalPages).toBe(2);
    expect(page.content.map((e) => [e.scope, e.hasMedia])).toEqual([
      ['GLOBAL', true],
      ['GLOBAL', false],
    ]);
  });
});

describe('GetCatalogExerciseService', () => {
  const setup = (found: object | null, file: object | null = null) => {
    const { mocks, repository } = fakeCatalog();
    mocks.find.mockResolvedValue(found);
    const sign = vi.fn().mockResolvedValue({ id: 'media' });
    const service = new GetCatalogExerciseService(
      repository,
      { findPlatform: vi.fn().mockResolvedValue(file) } as never,
      { sign } as never,
    );
    return { service, sign };
  };

  it('signs only the file of the platform', async () => {
    const found = globalExercise({ mediaId: 'media' });

    await expect(
      setup(found, media({ organizationId: null })).service.execute('ex'),
    ).resolves.toMatchObject({ scope: 'GLOBAL', media: { id: 'media' } });
    await expect(setup(found).service.execute('ex')).resolves.toMatchObject({
      media: null,
    });
    await expect(
      setup(globalExercise()).service.execute('ex'),
    ).resolves.toMatchObject({ media: null });
  });

  it('knows no other exercise', async () => {
    await expect(setup(null).service.execute('ex')).rejects.toMatchObject({
      status: 404,
    });
  });
});

describe('CreateCatalogExerciseService', () => {
  it('creates a curated exercise with a key of its own, and records it', async () => {
    const { writer, repository } = fakeCatalog({
      exercises: [globalExercise()],
    });

    await new CreateCatalogExerciseService(repository).execute(dto, 'admin');

    expect(writer.forgetRemoval).toHaveBeenCalledWith('agachamento-2');
    expect(writer.insert).toHaveBeenCalledWith(
      expect.objectContaining({
        catalogKey: 'agachamento-2',
        curatedAt: expect.any(Date),
      }),
    );
    expect(writer.audit).toHaveBeenCalledWith(
      expect.objectContaining({
        actorUserId: 'admin',
        action: 'catalog.exercise_created',
      }),
    );
  });

  it('refuses a file that is not of the platform', async () => {
    const { writer, repository } = fakeCatalog();
    writer.holdMedia.mockResolvedValue(false);

    await expect(
      new CreateCatalogExerciseService(repository).execute(dto, 'admin'),
    ).rejects.toMatchObject({ errorCode: 'media_not_found' });
    expect(writer.insert).not.toHaveBeenCalled();
  });
});

describe('UpdateCatalogExerciseService', () => {
  const run = (repository: never) =>
    new UpdateCatalogExerciseService(repository).execute(
      'ex',
      { ...dto, name: 'Novo' },
      'admin',
    );

  it('marks it as curated and records before and after', async () => {
    const { writer, repository } = fakeCatalog();
    writer.find.mockResolvedValue(globalExercise());

    await run(repository as never);

    expect(writer.update).toHaveBeenCalledWith(
      'ex',
      expect.objectContaining({ name: 'Novo', curatedAt: expect.any(Date) }),
    );
    expect(writer.audit).toHaveBeenCalledWith(
      expect.objectContaining({
        before: expect.objectContaining({ name: 'Agachamento' }),
        after: expect.objectContaining({ name: 'Novo' }),
      }),
    );
  });

  it('refuses an unknown exercise or file', async () => {
    const { writer, repository } = fakeCatalog();

    await expect(run(repository as never)).rejects.toMatchObject({
      status: 404,
    });
    writer.find.mockResolvedValue(globalExercise());
    writer.holdMedia.mockResolvedValue(false);
    await expect(run(repository as never)).rejects.toMatchObject({
      errorCode: 'media_not_found',
    });
    expect(writer.update).not.toHaveBeenCalled();
  });

  it('fails as a whole when the record cannot be written', async () => {
    const { writer, repository } = fakeCatalog();
    writer.find.mockResolvedValue(globalExercise());
    writer.audit.mockRejectedValue(new Error('audit'));

    await expect(run(repository as never)).rejects.toThrow('audit');
  });
});

describe('DeleteCatalogExerciseService', () => {
  it('removes and records, or finds nothing', async () => {
    const { writer, repository } = fakeCatalog();
    const service = new DeleteCatalogExerciseService(repository);

    await expect(service.execute('ex', 'admin')).rejects.toMatchObject({
      status: 404,
    });
    writer.find.mockResolvedValue(globalExercise());
    await service.execute('ex', 'admin');

    expect(writer.remove).toHaveBeenCalledOnce();
    expect(writer.audit).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'catalog.exercise_removed' }),
    );
  });
});
