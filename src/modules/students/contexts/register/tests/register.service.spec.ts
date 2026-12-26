import { describe, expect, it, vi } from 'vitest';
import { RegisterStudentService } from '../register.service';
import { fakeSeats } from '../../tests/fakeSeats';

const input = { name: 'João', email: ' JOAO@example.com ' };
const run = (options = {}, sent = 'sent') => {
  const fake = fakeSeats(options);
  const delivery = { sendByEmail: vi.fn().mockResolvedValue(sent) };
  const service = new RegisterStudentService(
    fake.students,
    fake.access,
    delivery as never,
  );
  return { fake, delivery, result: service.execute('org', input) };
};

describe('RegisterStudentService', () => {
  it('registers a pending student with the email normalized and invites', async () => {
    const { fake, delivery, result } = run({ activeStudents: 9 });

    await expect(result).resolves.toEqual({ id: 's1', inviteSent: true });
    expect(delivery.sendByEmail).toHaveBeenCalledWith(
      'org',
      expect.objectContaining({ email: 'joao@example.com' }),
    );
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

  it.each([30, 80])('follows a limit of %i seats', async (studentLimit) => {
    await expect(
      run({ studentLimit, activeStudents: studentLimit - 1 }).result,
    ).resolves.toMatchObject({ id: 's1' });
    await expect(
      run({ studentLimit, activeStudents: studentLimit }).result,
    ).rejects.toMatchObject({ errorCode: 'student_limit_reached' });
  });

  it('keeps the student when the mail fails', async () => {
    await expect(run({}, 'failed').result).resolves.toEqual({
      id: 's1',
      inviteSent: false,
    });
  });

  it.each([
    ['email', 'student_email_taken'],
    ['phone', 'student_phone_taken'],
  ])('refuses a repeated %s without inviting', async (taken, errorCode) => {
    const { delivery, result } = run({ taken });

    await expect(result).rejects.toMatchObject({ status: 409, errorCode });
    expect(delivery.sendByEmail).not.toHaveBeenCalled();
  });
});
