import { noPreviews } from '@shared/exercises/tests/fakeSigner';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  row,
  tree as plan,
} from '../../../../trainingPlans/contexts/tests/fakePlans';
import { fakeSessions, read, student } from '../../tests/fakeSessions';
import { StartSessionService } from '../start.service';

const workouts = [
  { id: 'a', name: 'Pernas', exercises: [row()] },
  { id: 'b', name: null, exercises: [row({ id: 'other' })] },
];

describe('StartSessionService', () => {
  let fake: ReturnType<typeof fakeSessions>;
  let service: StartSessionService;
  beforeEach(() => {
    fake = fakeSessions();
    fake.writer.findPlan.mockResolvedValue(plan({ workouts }));
    service = new StartSessionService(fake.repository, noPreviews);
  });

  it('copies the chosen workout of the plan of this student', async () => {
    const result = await service.execute(student, { workoutId: 'b' });

    expect(fake.mocks.transaction.mock.calls[0][0]).toBe('org');
    expect(fake.writer.lockStudent).toHaveBeenCalledWith('student');
    expect(fake.writer.insert).toHaveBeenCalledWith(
      expect.objectContaining({
        studentId: 'student',
        planId: 'plan',
        planName: 'Hipertrofia',
        workoutId: 'b',
        workoutPosition: 1,
        workoutName: null,
        exercises: workouts[1].exercises,
      }),
    );
    expect(fake.writer.close).not.toHaveBeenCalled();
    expect(result.id).toBe('session');
    expect(JSON.stringify(result)).not.toContain('mediaId');
  });

  it('replaces the open session the student agreed to leave', async () => {
    fake.writer.lockOpen.mockResolvedValue(read({ id: 'old' }));

    await service.execute(student, {
      workoutId: 'a',
      abandonSessionId: 'old',
    });

    expect(fake.writer.close).toHaveBeenCalledWith('old', 'INCOMPLETE');
    expect(fake.writer.insert).toHaveBeenCalled();
  });

  it.each([undefined, 'another'])(
    'refuses with a session open today and the confirmation %s',
    async (abandonSessionId) => {
      fake.writer.lockOpen.mockResolvedValue(read({ id: 'old' }));

      await expect(
        service.execute(student, { workoutId: 'a', abandonSessionId }),
      ).rejects.toMatchObject({
        response: { errorCode: 'session_in_progress' },
      });
      expect(fake.writer.close).not.toHaveBeenCalled();
      expect(fake.writer.insert).not.toHaveBeenCalled();
    },
  );

  it('leaves a session of another day behind without asking', async () => {
    fake.writer.lockOpen.mockResolvedValue(
      read({ id: 'old', day: '2020-01-01' }),
    );

    await service.execute(student, { workoutId: 'a' });

    expect(fake.writer.close).toHaveBeenCalledWith('old', 'INCOMPLETE');
    expect(fake.writer.insert).toHaveBeenCalled();
  });

  it.each([plan({ workouts }), null])(
    'creates nothing for a workout outside the plan',
    async (found) => {
      fake.writer.findPlan.mockResolvedValue(found);

      await expect(
        service.execute(student, { workoutId: 'removed' }),
      ).rejects.toMatchObject({ response: { errorCode: 'workout_not_found' } });
      expect(fake.writer.insert).not.toHaveBeenCalled();
    },
  );

  it('refuses a student that no longer exists', async () => {
    fake.writer.lockStudent.mockResolvedValue(false);

    await expect(service.execute(student, { workoutId: 'a' })).rejects.toThrow(
      'Student not found',
    );
  });

  it('answers not found if the new session is gone', async () => {
    fake.mocks.findById.mockResolvedValue(null);

    await expect(
      service.execute(student, { workoutId: 'a' }),
    ).rejects.toMatchObject({ response: { errorCode: 'session_not_found' } });
  });
});
