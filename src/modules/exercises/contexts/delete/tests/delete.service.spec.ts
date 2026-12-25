import { describe, expect, it } from 'vitest';
import { exercise, fakeExercises } from '../../tests/fakeExercises';
import { DeleteExerciseService } from '../delete.service';

function run(removed: boolean, visible: unknown = null) {
  const { mocks, repository } = fakeExercises();
  mocks.deleteOwn.mockResolvedValue(removed);
  mocks.findVisible.mockResolvedValue(visible);
  const service = new DeleteExerciseService(repository);
  return { mocks, result: service.execute('org', 'ex') };
}

describe('DeleteExerciseService', () => {
  it('deletes an own exercise', async () => {
    const { mocks, result } = run(true);

    await expect(result).resolves.toBeUndefined();
    expect(mocks.deleteOwn).toHaveBeenCalledWith('org', 'ex');
  });

  it('refuses a catalog exercise', async () => {
    await expect(
      run(false, exercise({ organizationId: null })).result,
    ).rejects.toMatchObject({ errorCode: 'exercise_read_only' });
  });

  it('treats one of another organization as missing', async () => {
    await expect(run(false).result).rejects.toMatchObject({ status: 404 });
  });
});
