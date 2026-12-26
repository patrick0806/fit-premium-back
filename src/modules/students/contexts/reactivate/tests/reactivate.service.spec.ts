import { describe, expect, it } from 'vitest';
import { StudentStatus } from '@config/database/schema';
import { ReactivateStudentService } from '../reactivate.service';
import { fakeSeats } from '../../tests/fakeSeats';

const run = (options: Parameters<typeof fakeSeats>[0]) => {
  const fake = fakeSeats(options);
  const service = new ReactivateStudentService(fake.students, fake.access);
  return { fake, result: service.execute('org', 's1') };
};

describe('ReactivateStudentService', () => {
  it.each([
    [StudentStatus.PENDING, 409],
    [StudentStatus.ACTIVE, 'UNCHANGED'],
    [StudentStatus.SUSPENDED, 'ACTIVE'],
    [null, 404],
  ])('from %s gives %s', async (status, outcome) => {
    const { fake, result } = run({ status });

    if (typeof outcome === 'number') {
      await expect(result).rejects.toMatchObject({ status: outcome });
    } else {
      await expect(result).resolves.toMatchObject({ status: 'ACTIVE' });
    }
    expect(fake.seats.activate).toHaveBeenCalledTimes(
      outcome === 'ACTIVE' ? 1 : 0,
    );
  });

  it.each([
    [{ activeStudents: 10 }, 'student_limit_reached'],
    [{ blocked: true }, 'subscription_required'],
  ])('changes nothing with %o', async (options, errorCode) => {
    const { fake, result } = run({
      status: StudentStatus.SUSPENDED,
      ...options,
    });

    await expect(result).rejects.toMatchObject({ errorCode });
    expect(fake.seats.activate).not.toHaveBeenCalled();
  });

  it.each([30, 80])('follows a limit of %i seats', async (studentLimit) => {
    const options = { status: StudentStatus.SUSPENDED, studentLimit };

    await expect(
      run({ ...options, activeStudents: studentLimit - 1 }).result,
    ).resolves.toMatchObject({ status: 'ACTIVE' });
    await expect(
      run({ ...options, activeStudents: studentLimit }).result,
    ).rejects.toMatchObject({ errorCode: 'student_limit_reached' });
  });

  it('keeps an active student even without a free seat', async () => {
    const { fake, result } = run({
      status: StudentStatus.ACTIVE,
      activeStudents: 10,
    });

    await expect(result).resolves.toMatchObject({ status: 'ACTIVE' });
    expect(fake.seats.activate).not.toHaveBeenCalled();
  });
});
