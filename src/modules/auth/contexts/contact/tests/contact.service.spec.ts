import { describe, expect, it, vi } from 'vitest';
import { UpdateContactService } from '../contact.service';

const user = {
  id: 'u1',
  email: 'ana@example.com',
  phoneNumber: null,
  password: 'hash',
};

function setup({
  valid = true,
  taken = null as string | null,
  fails = false,
} = {}) {
  const users = {
    findById: vi.fn().mockResolvedValue(user),
    updateContact: vi.fn(
      async (_id, contact) => taken ?? { ...user, ...contact },
    ),
  };
  const verification = {
    send: vi.fn(async () => {
      if (fails) throw new Error('refused');
    }),
  };
  const service = new UpdateContactService(
    users as never,
    { verify: vi.fn().mockResolvedValue(valid) } as never,
    verification as never,
  );
  const run = (email: string, phoneNumber: string | null = null) =>
    service.execute('u1', { email, phoneNumber, currentPassword: 'password' });
  return { users, verification, run };
}

describe('UpdateContactService', () => {
  it('changes the phone without asking to verify again', async () => {
    const { users, verification, run } = setup();

    const result = await run('ana@example.com', '11987654321');

    expect(users.updateContact).toHaveBeenCalledWith(
      'u1',
      { email: 'ana@example.com', phoneNumber: '11987654321' },
      false,
    );
    expect(result.user).not.toHaveProperty('password');
    expect(verification.send).not.toHaveBeenCalled();
  });

  it.each([
    [false, true],
    [true, false],
  ])(
    'sends a new verification link for a new email (failing: %s)',
    async (fails, verificationEmailSent) => {
      const { verification, run } = setup({ fails });

      await expect(run('novo@example.com')).resolves.toMatchObject({
        verificationEmailSent,
      });
      expect(verification.send).toHaveBeenCalledWith(
        expect.objectContaining({ email: 'novo@example.com' }),
      );
    },
  );

  it('changes nothing with a wrong password', async () => {
    const { users, run } = setup({ valid: false });

    await expect(run('novo@example.com')).rejects.toMatchObject({
      status: 422,
    });
    expect(users.updateContact).not.toHaveBeenCalled();
  });

  it.each([
    ['email', 'email_taken'],
    ['phone', 'phone_taken'],
  ])('refuses a repeated %s', async (taken, errorCode) => {
    const { verification, run } = setup({ taken });

    await expect(run('novo@example.com')).rejects.toMatchObject({
      status: 409,
      errorCode,
    });
    expect(verification.send).not.toHaveBeenCalled();
  });
});
