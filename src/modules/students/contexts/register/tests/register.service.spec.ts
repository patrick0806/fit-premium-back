import { describe, expect, it } from 'vitest';
import { RegisterStudentService } from '../register.service';
import { fakeSeats } from '../../tests/fakeSeats';

const input = { name: 'João', email: ' JOAO@example.com ' };
const run = (options = {}) => {
  const fake = fakeSeats(options);
  const service = new RegisterStudentService(fake.students, fake.access);
  return { fake, result: service.execute('org', input) };
};

describe('RegisterStudentService', () => {
  it('registers a pending student with the email normalized', async () => {
    const { fake, result } = run({ activeStudents: 9 });

    await expect(result).resolves.toMatchObject({ status: 'PENDING' });
    expect(fake.repository.withSeatLock).toHaveBeenCalledWith(
      'org',
      expect.any(Function),
    );
    expect(fake.seats.insertPending).toHaveBeenCalledWith({
      name: 'João',
      email: 'joao@example.com',
    });
  });

  it.each([
    [{ activeStudents: 10 }, 'student_limit_reached'],
    [{ blocked: true }, 'subscription_required'],
  ])('writes nothing with %o', async (options, errorCode) => {
    const { fake, result } = run(options);

    await expect(result).rejects.toMatchObject({ errorCode });
    expect(fake.seats.insertPending).not.toHaveBeenCalled();
  });

  it('refuses an email the organization already has', async () => {
    await expect(run({ emailTaken: true }).result).rejects.toMatchObject({
      status: 409,
      errorCode: 'student_email_taken',
    });
  });
});
