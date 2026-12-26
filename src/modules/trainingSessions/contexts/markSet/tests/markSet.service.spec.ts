import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TrainingSessionStatus } from '@config/database/schema';
import { fakeSessions, read, student } from '../../tests/fakeSessions';
import { markSetSchema } from '../markSet.schema';
import { MarkSetService } from '../markSet.service';

const address = { sessionId: 'session', exerciseId: 'first', setNumber: 2 };
const empty = { loadKg: null, reps: null };

describe('MarkSetService', () => {
  let fake: ReturnType<typeof fakeSessions>;
  let service: MarkSetService;
  beforeEach(() => {
    fake = fakeSessions();
    service = new MarkSetService(fake.repository);
  });
  afterEach(() => void vi.useRealTimers());

  it('stores a set without values', async () => {
    await service.execute(student, address, markSetSchema.parse({}));

    expect(fake.writer.lockSession).toHaveBeenCalledWith('student', 'session');
    expect(fake.writer.saveSet).toHaveBeenCalledWith({
      sessionExerciseId: 'first',
      setNumber: 2,
      ...empty,
    });
  });

  it('stores the load and repetitions informed', async () => {
    const values = { loadKg: 62.5, reps: 8 };

    await service.execute(student, address, markSetSchema.parse(values));

    expect(fake.writer.saveSet).toHaveBeenCalledWith(
      expect.objectContaining(values),
    );
  });

  it.each([
    { loadKg: -1 },
    { loadKg: 1000 },
    { loadKg: 1.234 },
    { reps: 1.5 },
    { reps: 1000 },
    { reps: -1 },
  ])('refuses %o', (values) => {
    expect(markSetSchema.safeParse(values).success).toBe(false);
  });

  it('takes load but not repetitions on an exercise by duration', async () => {
    const byTime = { ...address, exerciseId: 'last' };

    await expect(
      service.execute(student, byTime, { loadKg: null, reps: 3 }),
    ).rejects.toMatchObject({ response: { errorCode: 'reps_not_used' } });
    await service.execute(student, byTime, { loadKg: 10, reps: null });
    expect(fake.writer.saveSet).toHaveBeenCalledTimes(1);
  });

  it.each([
    { ...address, exerciseId: 'unknown' },
    { ...address, setNumber: 0 },
    { ...address, setNumber: 4 },
  ])('answers set not found for %o', async (wrong) => {
    await expect(service.execute(student, wrong, empty)).rejects.toMatchObject({
      response: { errorCode: 'set_not_found' },
    });
    expect(fake.writer.saveSet).not.toHaveBeenCalled();
  });

  it('hides a session that is not of the student', async () => {
    fake.writer.lockSession.mockResolvedValue(null);

    await expect(
      service.execute(student, address, empty),
    ).rejects.toMatchObject({ response: { errorCode: 'session_not_found' } });
  });

  it.each([TrainingSessionStatus.COMPLETED, TrainingSessionStatus.INCOMPLETE])(
    'refuses a %s session',
    async (status) => {
      fake.writer.lockSession.mockResolvedValue(read({ status }));

      await expect(
        service.execute(student, address, empty),
      ).rejects.toMatchObject({ response: { errorCode: 'session_closed' } });
      expect(fake.writer.saveSet).not.toHaveBeenCalled();
    },
  );

  it('refuses after midnight of Brasília', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-03-11T03:00:01Z'));
    fake.writer.lockSession.mockImplementation(async () =>
      read({ day: '2026-03-10' }),
    );

    await expect(
      service.execute(student, address, empty),
    ).rejects.toMatchObject({ response: { errorCode: 'session_closed' } });
  });
});
