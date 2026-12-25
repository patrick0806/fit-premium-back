import { describe, expect, it, vi } from 'vitest';
import { exercise, fakeExercises, fakeMedia, media } from '../../tests/fakeExercises';
import type { MediaUrlService } from '../../media/url/url.service';
import { GetExerciseService } from '../get.service';

function run(found: ReturnType<typeof exercise> | null) {
  const exercises = fakeExercises();
  const files = fakeMedia();
  exercises.mocks.findVisible.mockResolvedValue(found);
  files.mocks.findVisible.mockResolvedValue(media());
  const urls = { sign: vi.fn().mockResolvedValue({ id: 'media' }) };
  const service = new GetExerciseService(
    exercises.repository,
    files.repository,
    urls as unknown as MediaUrlService,
  );
  return { urls, result: service.execute('org', 'ex') };
}

describe('GetExerciseService', () => {
  it('returns the record with a temporary address of the file', async () => {
    const { result } = run(exercise({ mediaId: 'media' }));

    await expect(result).resolves.toMatchObject({
      id: 'ex',
      scope: 'OWN',
      instructions: 'Desça.\nSuba.',
      media: { id: 'media' },
    });
  });

  it('returns a catalog exercise without media', async () => {
    const { urls, result } = run(exercise({ organizationId: null }));

    await expect(result).resolves.toMatchObject({
      scope: 'GLOBAL',
      media: null,
    });
    expect(urls.sign).not.toHaveBeenCalled();
  });

  it('answers 404 for what the organization cannot see', async () => {
    await expect(run(null).result).rejects.toMatchObject({ status: 404 });
  });
});
