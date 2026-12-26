import { describe, expect, it, vi } from 'vitest';
import type { PasswordHasher } from '@nestjs/authentication';
import type { StudentsRepository } from '@shared/repository';
import { ChangeStudentPasswordService } from '../password.service';

function setup(student: object | null = { password: 'hash:atual-123' }) {
  const repository = {
    findById: vi.fn().mockResolvedValue(student),
    update: vi.fn(),
  };
  const service = new ChangeStudentPasswordService(
    repository as unknown as StudentsRepository,
    {
      verify: vi.fn(async (plain: string, hash: string) => `hash:${plain}` === hash),
      hash: vi.fn(async (plain: string) => `hash:${plain}`),
    } as unknown as PasswordHasher,
  );
  const change = (currentPassword: string, newPassword: string) =>
    service.execute(
      { id: 's', organizationId: 'org' } as never,
      { currentPassword, newPassword },
    );
  return { repository, change };
}

describe('ChangeStudentPasswordService', () => {
  it('changes the account of the organization and ends links and sessions', async () => {
    const { change, repository } = setup();

    await change('atual-123', 'nova-senha-456');

    expect(repository.update).toHaveBeenCalledWith(
      'org',
      's',
      { password: 'hash:nova-senha-456' },
      { removePurposes: ['PASSWORD_RESET'], endSessions: true },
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
    expect(repository.update).not.toHaveBeenCalled();
  });

  it('refuses a student that is gone', async () => {
    await expect(setup(null).change('a', 'b')).rejects.toMatchObject({
      status: 404,
    });
  });
});
