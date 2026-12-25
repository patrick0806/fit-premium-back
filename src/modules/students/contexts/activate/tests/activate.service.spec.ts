import { describe, expect, it } from 'vitest';
import { StudentStatus } from '@config/database/schema';
import { ActivateStudentService } from '../activate.service';
import { fakeSeats } from '../../tests/fakeSeats';

const run = (options: Parameters<typeof fakeSeats>[0]) => {
  const fake = fakeSeats(options);
  const service = new ActivateStudentService(fake.students, fake.access);
  return { fake, result: service.execute('org', 's1') };
};

describe('ActivateStudentService', () => {
  it.each([
    [StudentStatus.PENDING, 'ACTIVE'],
    [StudentStatus.ACTIVE, 409],
    [StudentStatus.SUSPENDED, 409],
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
    const { fake, result } = run({ status: StudentStatus.PENDING, ...options });

    await expect(result).rejects.toMatchObject({ errorCode });
    expect(fake.seats.activate).not.toHaveBeenCalled();
  });
});
