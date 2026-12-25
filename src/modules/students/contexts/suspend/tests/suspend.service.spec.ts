import { describe, expect, it } from 'vitest';
import { StudentStatus } from '@config/database/schema';
import { SuspendStudentService } from '../suspend.service';
import { fakeSeats } from '../../tests/fakeSeats';

const run = (status: StudentStatus | null) => {
  const fake = fakeSeats({ status });
  return new SuspendStudentService(fake.students).execute('org', 's1');
};

describe('SuspendStudentService', () => {
  it.each([StudentStatus.ACTIVE, StudentStatus.SUSPENDED])(
    'leaves a student that was %s suspended',
    async (status) => {
      await expect(run(status)).resolves.toMatchObject({ status: 'SUSPENDED' });
    },
  );

  it('ends the sessions of the student', async () => {
    const fake = fakeSeats({ status: StudentStatus.ACTIVE });

    await new SuspendStudentService(fake.students).execute('org', 's1');

    expect(fake.repository.revokeSessions).toHaveBeenCalledWith('s1');
  });

  it('refuses a pending invite', async () => {
    await expect(run(StudentStatus.PENDING)).rejects.toMatchObject({
      status: 409,
      errorCode: 'student_status_conflict',
    });
  });

  it('does not find an unknown student', async () => {
    await expect(run(null)).rejects.toMatchObject({ status: 404 });
  });
});
