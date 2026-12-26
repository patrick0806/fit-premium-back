import { describe, expect, it } from 'vitest';
import { exerciseSchema } from '@shared/exercises/exercise.schema';
import { dto, exercise, fakeExercises } from '../../tests/fakeExercises';
import { CreateExerciseService } from '../create.service';

const valid = {
  name: 'Agachamento',
  muscleGroup: 'QUADRICEPS',
  category: 'MACHINE',
};

describe('CreateExerciseService', () => {
  it('creates the exercise of the organization', async () => {
    const { mocks, repository } = fakeExercises();
    mocks.create.mockResolvedValue(exercise({ id: 'new' }));

    const result = await new CreateExerciseService(repository).execute(
      'org',
      dto,
    );

    expect(result).toEqual({ id: 'new' });
    expect(mocks.create).toHaveBeenCalledWith('org', dto);
  });

  it('refuses media of another organization or not verified', async () => {
    const { mocks, repository } = fakeExercises();
    mocks.create.mockResolvedValue('media_missing');

    await expect(
      new CreateExerciseService(repository).execute('org', dto),
    ).rejects.toMatchObject({ errorCode: 'media_not_found' });
  });

  it('accepts only name, group and category', () => {
    expect(exerciseSchema.parse(valid)).toEqual({
      ...valid,
      instructions: null,
      videoUrl: null,
      mediaId: null,
    });
    expect(
      exerciseSchema.parse({ ...valid, instructions: ' ', videoUrl: '' }),
    ).toMatchObject({ instructions: null, videoUrl: null });
  });

  it.each([
    ['name', { name: undefined }],
    ['name', { name: '   ' }],
    ['name', { name: 'a'.repeat(121) }],
    ['muscleGroup', { muscleGroup: 'LEGS' }],
    ['category', { category: undefined }],
    ['instructions', { instructions: 'a'.repeat(2001) }],
    ['videoUrl', { videoUrl: 'http://youtube.com/watch?v=x' }],
    ['videoUrl', { videoUrl: 'https://user:secret@x.test/v' }],
    ['videoUrl', { videoUrl: 'javascript:alert(1)' }],
    ['videoUrl', { videoUrl: `https://x.test/${'a'.repeat(500)}` }],
    ['mediaId', { mediaId: 'abc' }],
  ])('points at %s when invalid: %o', (field, change) => {
    const result = exerciseSchema.safeParse({ ...valid, ...change });

    expect(result.error?.issues[0].path).toEqual([field]);
  });

  it('keeps the line breaks of the instructions', () => {
    const { instructions } = exerciseSchema.parse({
      ...valid,
      instructions: 'um\ndois',
    });

    expect(instructions).toBe('um\ndois');
  });
});
