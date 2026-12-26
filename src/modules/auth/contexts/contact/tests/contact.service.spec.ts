import { describe, expect, it, vi } from 'vitest';
import { UpdateContactService } from '../contact.service';

const user = {
  id: 'u1',
  email: 'ana@example.com',
  phoneNumber: null,
  password: 'hash',
  emailVerified: true,
};

function setup({
  valid = true,
  taken = null as string | null,
  fails = false,
  verified = true,
  noticeFails = false,
} = {}) {
  const users = {
    findById: vi.fn().mockResolvedValue({ ...user, emailVerified: verified }),
    updateContact: vi.fn(
      async (_id, contact) => taken ?? { ...user, ...contact },
    ),
  };
  const verification = {
    send: vi.fn(async () => {
      if (fails) throw new Error('refused');
    }),
  };
  const notice = {
    send: vi.fn(async () => {
      if (noticeFails) throw new Error('refused');
    }),
  };
  const service = new UpdateContactService(
    users as never,
    { verify: vi.fn().mockResolvedValue(valid) } as never,
    verification as never,
    notice as never,
  );
  const run = (email: string, phoneNumber: string | null = null) =>
    service.execute('u1', { email, phoneNumber, currentPassword: 'password' });
  return { users, verification, notice, run };
}

describe('UpdateContactService', () => {
  it('changes the phone without asking to verify again', async () => {
    const { users, verification, run } = setup();

    const result = await run('ana@example.com', '11987654321');

    expect(users.updateContact).toHaveBeenCalledWith(
      'u1',
      { email: 'ana@example.com', phoneNumber: '11987654321' },
      { emailChanged: false, endSessions: true },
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

  it('ends no session and warns nobody when nothing changes', async () => {
    const { users, notice, run } = setup();

    await expect(run('ana@example.com')).resolves.toMatchObject({
      changed: false,
    });
    expect(users.updateContact.mock.calls[0]).toContainEqual({
      emailChanged: false,
      endSessions: false,
    });
    expect(notice.send).not.toHaveBeenCalled();
  });

  it('warns the previous verified address, without the new value', async () => {
    const { notice, run } = setup();

    await run('novo@example.com', '11987654321');

    expect(notice.send).toHaveBeenCalledWith('ana@example.com', {
      emailChanged: true,
      phoneChanged: true,
    });
  });

  it('warns nobody at an address that was never verified', async () => {
    const { notice, run } = setup({ verified: false });

    await run('novo@example.com');

    expect(notice.send).not.toHaveBeenCalled();
  });

  it('keeps the change when the notice cannot be sent', async () => {
    const { run } = setup({ noticeFails: true });

    await expect(run('novo@example.com')).resolves.toMatchObject({
      changed: true,
    });
  });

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
