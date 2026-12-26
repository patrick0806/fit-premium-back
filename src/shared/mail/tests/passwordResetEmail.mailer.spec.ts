import { describe, expect, it, vi } from 'vitest';
import { PasswordResetMailer } from '../passwordResetEmail.mailer';

const build = (role: string) =>
  new PasswordResetMailer(
    {
      findCredentials: vi.fn().mockResolvedValue({
        user: { id: 'u1', email: 'a@example.com', role },
        passwordHash: 'hash',
      }),
    } as never,
    {} as never,
    { registerHandler: vi.fn() } as never,
    {} as never,
  );

describe('PasswordResetMailer.findUser', () => {
  it('finds an owner', async () => {
    await expect(build('USER').findUser('a@example.com')).resolves.toEqual({
      id: 'u1',
      email: 'a@example.com',
      passwordHash: 'hash',
    });
  });

  it('does not know a platform administrator, so no link is sent', async () => {
    await expect(build('ADMIN').findUser('a@example.com')).resolves.toBeNull();
  });
});
