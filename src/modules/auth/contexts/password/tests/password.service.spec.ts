import { describe, expect, it, vi } from 'vitest';
import type { PasswordHasher } from '@nestjs/authentication';
import type { UsersRepository } from '@shared/repository';
import { ChangePasswordService } from '../password.service';

function setup(user: object | null = { password: 'hash:atual-123' }) {
  const repository = {
    findById: vi.fn().mockResolvedValue(user),
    changePassword: vi.fn(),
  };
  const service = new ChangePasswordService(
    repository as unknown as UsersRepository,
    {
      verify: vi.fn(async (plain: string, hash: string) => `hash:${plain}` === hash),
      hash: vi.fn(async (plain: string) => `hash:${plain}`),
    } as unknown as PasswordHasher,
  );
  const change = (currentPassword: string, newPassword: string) =>
    service.execute('u', { currentPassword, newPassword });
  return { repository, change };
}

describe('ChangePasswordService', () => {
  it('stores the hash of the new password', async () => {
    const { change, repository } = setup();

    await change('atual-123', 'nova-senha-456');

    expect(repository.changePassword).toHaveBeenCalledWith(
      'u',
      'hash:nova-senha-456',
    );
  });

  it.each([
    ['a wrong current password', 'errada', 'nova-senha-456', 'password_incorrect'],
    ['the current one as new', 'atual-123', 'atual-123', 'password_unchanged'],
  ])('refuses %s', async (_case, current, next, errorCode) => {
    const { change, repository } = setup();

    await expect(change(current, next)).rejects.toMatchObject({
      status: 422,
      options: { errorCode },
    });
    expect(repository.changePassword).not.toHaveBeenCalled();
  });

  it('refuses an account that is gone', async () => {
    await expect(setup(null).change('a', 'b')).rejects.toMatchObject({
      status: 401,
    });
  });
});
