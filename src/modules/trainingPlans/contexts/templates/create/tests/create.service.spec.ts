import { describe, expect, it } from 'vitest';
import { content, fakePlans, input } from '../../../tests/fakePlans';
import { CreateTemplateService } from '../create.service';

describe('CreateTemplateService', () => {
  it('copies the exercise of the library into the template', async () => {
    const { repository, writer, mocks } = fakePlans();

    const result = await new CreateTemplateService(repository).execute(
      'org',
      content(input({ exerciseId: 'ex' }), input({ exerciseId: 'ex' })),
    );

    expect(result).toEqual({ id: 'new-plan' });
    expect(mocks.transaction.mock.calls[0][0]).toBe('org');
    const [studentId, rows] = writer.insert.mock.calls[0];
    expect(studentId).toBeNull();
    const [first, second] = rows.workouts[0].exercises;
    expect(first).toMatchObject({
      exerciseId: 'ex',
      name: 'Agachamento',
      mediaId: 'new',
      sets: 4,
      loadKg: 40,
    });
    expect(second.id).not.toBe(first.id);
    expect(writer.holdMedia).toHaveBeenCalledWith(['new', 'new']);
  });

  it('refuses an exercise the organization cannot see', async () => {
    const { repository, writer } = fakePlans();
    writer.libraryExercises.mockResolvedValue([]);

    await expect(
      new CreateTemplateService(repository).execute('org', content()),
    ).rejects.toMatchObject({ errorCode: 'exercise_not_found' });
    expect(writer.insert).not.toHaveBeenCalled();
  });

  it('refuses ids in something new', async () => {
    const { repository } = fakePlans();
    const service = new CreateTemplateService(repository);
    const withWorkout = content();
    withWorkout.workouts[0].id = 'workout';

    for (const data of [content(input({ id: 'item' })), withWorkout]) {
      await expect(service.execute('org', data)).rejects.toMatchObject({
        errorCode: 'plan_item_not_found',
      });
    }
  });

  it('refuses a file that can no longer be used', async () => {
    const { repository, writer } = fakePlans();
    writer.holdMedia.mockResolvedValue(false);

    await expect(
      new CreateTemplateService(repository).execute('org', content()),
    ).rejects.toMatchObject({ errorCode: 'media_not_found' });
  });
});
