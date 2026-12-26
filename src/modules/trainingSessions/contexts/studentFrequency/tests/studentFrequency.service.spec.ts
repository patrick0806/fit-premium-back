import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { StudentStatus } from '@config/database/schema';
import { MonthlyFrequencyService } from '../../monthlyFrequency.service';
import { fakeFrequency } from '../../tests/fakeFrequency';
import { fakeSeats } from '../../../../students/contexts/tests/fakeSeats';
import { StudentFrequencyService } from '../studentFrequency.service';

const run = (status: StudentStatus | null, options = {}) => {
  const fake = fakeFrequency(options);
  const service = new StudentFrequencyService(
    fakeSeats({ status }).students,
    new MonthlyFrequencyService(fake.repository),
  );
  return { result: service.execute('org', 's1', {}), fake };
};

describe('StudentFrequencyService', () => {
  beforeEach(() =>
    vi.useFakeTimers({ now: new Date('2026-12-10T12:00:00-03:00') }),
  );
  afterEach(() => vi.useRealTimers());

  it('answers for an active student', async () => {
    await expect(
      run(StudentStatus.ACTIVE, { completed: 4 }).result,
    ).resolves.toMatchObject({ frequency: { expected: 4.3, percent: 93 } });
  });

  it('answers for a suspended student, without the days off', async () => {
    await expect(
      run(StudentStatus.SUSPENDED, { suspendedSince: '2026-12-08' }).result,
    ).resolves.toMatchObject({ frequency: { expected: 3 } });
  });

  it('has nothing for who never activated', async () => {
    await expect(
      run(StudentStatus.PENDING, { activation: null }).result,
    ).resolves.toEqual({ frequency: null });
  });

  it('does not find an unknown student', async () => {
    const { result, fake } = run(null);

    await expect(result).rejects.toMatchObject({ status: 404 });
    expect(fake.read).not.toHaveBeenCalled();
  });
});
