import { describe, expect, it } from 'vitest';
import { exercise } from '../../../../../exercises/contexts/tests/fakeExercises';
import { content, fakePlans, input, tree } from '../../../tests/fakePlans';
import { AssignPlanService } from '../assign.service';

const fromTemplate = { templateId: 't', weeklyFrequency: 3, replace: false };

describe('AssignPlanService', () => {
  it('copies the template with new ids, without reading the library', async () => {
    const { repository, writer } = fakePlans();

    await new AssignPlanService(repository).execute('org', 's', fromTemplate);

    expect(writer.lockTemplate).toHaveBeenCalledWith('t', 'share');
    expect(writer.libraryExercises).not.toHaveBeenCalled();
    const [studentId, rows] = writer.insert.mock.calls[0];
    expect(studentId).toBe('s');
    expect(rows.name).toBe('Hipertrofia');
    expect(rows.workouts[0].id).not.toBe('workout');
    expect(rows.workouts[0].exercises[0].id).not.toBe('item');
    expect(rows.workouts[0].exercises[0].mediaId).toBe('media');
    expect(writer.holdMedia).toHaveBeenCalledWith(['media']);
    expect(writer.recordFrequency).toHaveBeenCalledWith('s', 3);
  });

  it('gives a ready template without creating a template', async () => {
    const { repository, writer } = fakePlans();
    writer.catalogExercises.mockImplementation(async (keys: string[]) =>
      keys.map((catalogKey) => ({ id: `id-${catalogKey}`, catalogKey })),
    );
    writer.libraryExercises.mockImplementation(async (ids: string[]) =>
      ids.map((id) => exercise({ id })),
    );

    await new AssignPlanService(repository).execute('org', 's', {
      readyTemplateKey: 'upper-lower',
      weeklyFrequency: 4,
      replace: false,
    });

    expect(writer.lockTemplate).not.toHaveBeenCalled();
    expect(writer.insert).toHaveBeenCalledTimes(1);
    const [studentId, rows] = writer.insert.mock.calls[0];
    expect(studentId).toBe('s');
    expect(rows.name).toBe('Superior e inferior');
    expect(rows.workouts).toHaveLength(2);
  });

  it('keeps the current plan when the ready template is unknown', async () => {
    const { repository, writer } = fakePlans();
    writer.findStudentPlan.mockResolvedValue(tree());

    await expect(
      new AssignPlanService(repository).execute('org', 's', {
        readyTemplateKey: 'nope',
        weeklyFrequency: 4,
        replace: true,
      }),
    ).rejects.toMatchObject({ errorCode: 'template_not_found' });
    expect(writer.remove).not.toHaveBeenCalled();
  });

  it('builds a plan from scratch', async () => {
    const { repository, writer } = fakePlans();

    await new AssignPlanService(repository).execute('org', 's', {
      weeklyFrequency: 2,
      replace: false,
      ...content(input({ exerciseId: 'ex' })),
    });

    expect(writer.insert.mock.calls[0][1].name).toBe('Novo nome');
  });

  it('does not erase the current plan without confirmation', async () => {
    const { repository, writer } = fakePlans();
    writer.findStudentPlan.mockResolvedValue(tree());

    await expect(
      new AssignPlanService(repository).execute('org', 's', fromTemplate),
    ).rejects.toMatchObject({ errorCode: 'plan_exists' });
    expect(writer.remove).not.toHaveBeenCalled();
  });

  it('replaces it when confirmed, recording only a change of frequency', async () => {
    const { repository, writer } = fakePlans();
    writer.findStudentPlan.mockResolvedValue(tree());
    writer.currentFrequency.mockResolvedValue(3);

    await new AssignPlanService(repository).execute('org', 's', {
      ...fromTemplate,
      replace: true,
    });

    expect(writer.remove).toHaveBeenCalledWith('plan');
    expect(writer.insert).toHaveBeenCalled();
    expect(writer.recordFrequency).not.toHaveBeenCalled();
  });

  it('refuses a student or a template of another organization', async () => {
    const student = fakePlans();
    student.writer.lockStudent.mockResolvedValue(false);
    await expect(
      new AssignPlanService(student.repository).execute('org', 's', fromTemplate),
    ).rejects.toThrow('Student not found');

    const template = fakePlans();
    template.writer.lockTemplate.mockResolvedValue(null);
    await expect(
      new AssignPlanService(template.repository).execute('org', 's', fromTemplate),
    ).rejects.toMatchObject({ errorCode: 'template_not_found' });
    expect(template.writer.insert).not.toHaveBeenCalled();
  });
});
