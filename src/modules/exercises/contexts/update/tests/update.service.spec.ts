import { describe, expect, it } from 'vitest';
import { dto, exercise, fakeExercises } from '../../tests/fakeExercises';
import { UpdateExerciseService } from '../update.service';

function run(saved: unknown, visible: unknown = null) {
  const { mocks, repository } = fakeExercises();
  mocks.updateOwn.mockResolvedValue(saved);
  mocks.findVisible.mockResolvedValue(visible);
  const service = new UpdateExerciseService(repository);
  return { mocks, result: service.execute('org', 'ex', dto) };
}

describe('UpdateExerciseService', () => {
  it('replaces the fields of an own exercise', async () => {
    const { mocks, result } = run(exercise());

    await result;

    expect(mocks.updateOwn).toHaveBeenCalledWith('org', 'ex', dto);
    expect(mocks.findVisible).not.toHaveBeenCalled();
  });

  it.each([
    ['media', 'media_missing', null, { errorCode: 'media_not_found' }],
    [
      'a catalog exercise',
      null,
      exercise({ organizationId: null }),
      { status: 403, errorCode: 'exercise_read_only' },
    ],
    ['another organization', null, null, { status: 404 }],
  ])('refuses %s', async (_, saved, visible, error) => {
    await expect(run(saved, visible).result).rejects.toMatchObject(error);
  });
});
