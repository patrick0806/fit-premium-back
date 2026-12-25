import { describe, expect, it } from 'vitest';
import { exercise, fakeExercises } from '../../tests/fakeExercises';
import { CopyExerciseService } from '../copy.service';

const global = exercise({
  id: 'global',
  organizationId: null,
  catalogKey: 'agachamento',
  videoUrl: 'https://x.test/v',
  mediaId: 'media',
});

function run(found: unknown, saved: unknown = exercise({ id: 'copy' })) {
  const { mocks, repository } = fakeExercises();
  mocks.findVisible.mockResolvedValue(found);
  mocks.create.mockResolvedValue(saved);
  const service = new CopyExerciseService(repository);
  return { mocks, result: service.execute('org', 'global') };
}

describe('CopyExerciseService', () => {
  it('copies every field and the media, without the catalog key', async () => {
    const { mocks, result } = run(global);

    await expect(result).resolves.toEqual({ id: 'copy' });
    expect(mocks.create).toHaveBeenCalledWith('org', {
      name: global.name,
      muscleGroup: global.muscleGroup,
      category: global.category,
      instructions: global.instructions,
      videoUrl: global.videoUrl,
      mediaId: 'media',
    });
  });

  it.each([
    ['an own exercise', exercise(), { errorCode: 'exercise_not_global' }],
    ['another organization', null, { status: 404 }],
  ])('refuses %s', async (_, found, error) => {
    const { mocks, result } = run(found);

    await expect(result).rejects.toMatchObject(error);
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it('refuses a copy whose media is gone', async () => {
    await expect(run(global, 'media_missing').result).rejects.toMatchObject({
      errorCode: 'media_not_found',
    });
  });
});
