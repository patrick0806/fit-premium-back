import { describe, expect, it } from 'vitest';
import { content, fakePlans, input, tree } from '../../../tests/fakePlans';
import { UpdateTemplateService } from '../update.service';

const edit = (revision = 'rev') => {
  const data = content(input({ id: 'item' }));
  data.workouts[0].id = 'workout';
  return { ...data, revision };
};

describe('UpdateTemplateService', () => {
  it('keeps the copy and the ids of an item, without reading the library', async () => {
    const { repository, writer } = fakePlans();

    await new UpdateTemplateService(repository).execute('org', 'plan', edit());

    expect(writer.lockTemplate).toHaveBeenCalledWith('plan', 'update');
    expect(writer.libraryExercises).toHaveBeenCalledWith([]);
    const [planId, rows] = writer.save.mock.calls[0];
    expect(planId).toBe('plan');
    expect(rows.workouts[0].id).toBe('workout');
    expect(rows.workouts[0].exercises[0]).toMatchObject({
      id: 'item',
      name: 'Agachamento antigo',
      mediaId: 'media',
      sets: 4,
    });
  });

  it('refuses a stale revision', async () => {
    const { repository, writer } = fakePlans();

    await expect(
      new UpdateTemplateService(repository).execute('org', 'plan', edit('old')),
    ).rejects.toMatchObject({ errorCode: 'plan_changed' });
    expect(writer.save).not.toHaveBeenCalled();
  });

  it('treats a template of another organization as missing', async () => {
    const { repository, writer } = fakePlans();
    writer.lockTemplate.mockResolvedValue(null);

    await expect(
      new UpdateTemplateService(repository).execute('org', 'plan', edit()),
    ).rejects.toMatchObject({ errorCode: 'template_not_found' });
  });

  it('refuses an item of another plan', async () => {
    const { repository, writer } = fakePlans();
    writer.lockTemplate.mockResolvedValue(tree({ workouts: [] }));

    await expect(
      new UpdateTemplateService(repository).execute('org', 'plan', edit()),
    ).rejects.toMatchObject({ errorCode: 'plan_item_not_found' });
  });
});
