import { noPreviews } from '@shared/exercises/tests/fakeSigner';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  TrainingPlansRepository,
  TrainingSessionsRepository,
} from '@shared/repository';
import { fakePlans, row, tree } from '../../../tests/fakePlans';
import { ViewOwnPlanService } from '../plan.service';

const student = { kind: 'student' as const, id: 's', organizationId: 'org' , anamnesisOnly: false};

const findLastCompleted = vi.fn();
const serviceFor = (repository: TrainingPlansRepository) =>
  new ViewOwnPlanService(repository, {
    findLastCompleted,
  } as unknown as TrainingSessionsRepository, noPreviews);

describe('ViewOwnPlanService', () => {
  beforeEach(() => {
    findLastCompleted.mockReset().mockResolvedValue(null);
  });

  it('reads only the plan of the signed-in student, without internal data', async () => {
    const { repository, mocks } = fakePlans();
    mocks.findStudentPlan.mockResolvedValue({ plan: tree(), weeklyFrequency: 3 });

    const result = await serviceFor(repository).execute(student);

    expect(mocks.findStudentPlan).toHaveBeenCalledWith('org', 's');
    expect(Object.keys(result.plan!)).toEqual([
      'name',
      'weeklyFrequency',
      'workouts',
      'suggestedWorkoutId',
    ]);
    const text = JSON.stringify(result);
    for (const secret of ['mediaId', 'exerciseId', 'studentId', 'revision', 'url']) {
      expect(text.includes(`"${secret}"`)).toBe(false);
    }
  });

  it('says there is no plan', async () => {
    const { repository, mocks } = fakePlans();
    mocks.findStudentPlan.mockResolvedValue({ plan: null, weeklyFrequency: null });

    await expect(
      serviceFor(repository).execute(student),
    ).resolves.toEqual({ plan: null });
  });

  const workouts = (...ids: string[]) =>
    ids.map((id) => ({ id, name: null, exercises: [row({ id })] }));
  const suggestedFor = async (ids: string[]) => {
    const { repository, mocks } = fakePlans();
    mocks.findStudentPlan.mockResolvedValue({
      plan: tree({ workouts: workouts(...ids) }),
      weeklyFrequency: null,
    });
    const { plan } = await serviceFor(repository).execute(student);
    return plan && plan.suggestedWorkoutId;
  };

  it('suggests the first workout of the sequence', async () => {
    await expect(suggestedFor(['a', 'b', 'c'])).resolves.toBe('a');
  });

  it('follows the sequence when it is reordered', async () => {
    await expect(suggestedFor(['b', 'a', 'c'])).resolves.toBe('b');
  });

  it('moves on from the last completed workout of this student', async () => {
    findLastCompleted.mockResolvedValue({
      planId: 'plan',
      workoutId: 'a',
      workoutPosition: 0,
    });

    await expect(suggestedFor(['a', 'b', 'c'])).resolves.toBe('b');
    expect(findLastCompleted).toHaveBeenCalledWith('org', 's');
  });

  it('answers no plan for one without workouts', async () => {
    await expect(suggestedFor([])).resolves.toBeNull();
  });
});
