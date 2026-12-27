import { describe, expect, it } from 'vitest';
import { MediaSigner } from '@shared/exercises/mediaSigner';
import {
  fakeMedia,
  media,
  memoryDisk,
} from '../../../../../exercises/contexts/tests/fakeExercises';
import { fakePlans } from '../../../tests/fakePlans';
import { ViewOwnMediaService } from '../media.service';

const student = { kind: 'student' as const, id: 's', organizationId: 'org' , anamnesisOnly: false};

function run(item: { mediaId: string | null } | null, visible = true) {
  const plans = fakePlans();
  const files = fakeMedia();
  plans.mocks.findStudentItem.mockResolvedValue(item);
  files.mocks.findVisible.mockResolvedValue(visible ? media() : null);
  const service = new ViewOwnMediaService(
    plans.repository,
    files.repository,
    new MediaSigner(memoryDisk()),
  );
  return { plans, files, result: service.execute(student, 'item') };
}

describe('ViewOwnMediaService', () => {
  it('signs the file of an exercise of the own plan', async () => {
    const { plans, files, result } = run({ mediaId: 'media' });

    const found = await result;

    expect(plans.mocks.findStudentItem).toHaveBeenCalledWith('org', 's', 'item');
    expect(files.mocks.findVisible).toHaveBeenCalledWith('org', 'media');
    expect(Object.keys(found)).toEqual([
      'kind',
      'animation',
      'url',
      'expiresAt',
    ]);
  });

  it.each([
    ['of another student or organization', null, true],
    ['without a file', { mediaId: null }, true],
    ['whose file is not visible', { mediaId: 'media' }, false],
  ])('answers as missing for an exercise %s', async (_case, item, visible) => {
    await expect(run(item, visible).result).rejects.toMatchObject({
      errorCode: 'media_not_found',
      status: 404,
    });
  });
});
