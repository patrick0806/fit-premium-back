import { describe, expect, it, vi } from 'vitest';
import {
  StudentLinkPurpose,
  StudentStatus,
  type Student,
} from '@config/database/schema';
import {
  AREA,
  fakeStudent,
} from '@modules/students/contexts/tests/fakeStudent';
import { StudentPasswordForgotService } from '../passwordForgot/passwordForgot.service';
import { StudentPasswordResetService } from '../passwordReset/passwordReset.service';

const NOW = new Date('2026-03-01T10:00:00Z');
const active = fakeStudent({ status: StudentStatus.ACTIVE });

function forgot(student: Student | null, { fails = false } = {}) {
  const links = { issue: vi.fn().mockResolvedValue('tok') };
  const mailer = {
    sendPasswordReset: vi.fn(async () => {
      if (fails) throw new Error('refused');
    }),
  };
  const service = new StudentPasswordForgotService(
    { findOpen: vi.fn().mockResolvedValue({ id: 'org' }) } as never,
    { findByLogin: vi.fn().mockResolvedValue(student) } as never,
    links as never,
    { of: vi.fn().mockResolvedValue(AREA) } as never,
    mailer as never,
  );
  return {
    links,
    mailer,
    result: service.execute('code', 'joao@example.com', NOW),
  };
}

describe('StudentPasswordForgotService', () => {
  it('sends a link of one hour, with the brand, to an active student', async () => {
    const { links, mailer, result } = forgot(active);

    await result;

    expect(links.issue).toHaveBeenCalledWith(
      expect.objectContaining({
        purpose: 'PASSWORD_RESET',
        expiresAt: new Date('2026-03-01T11:00:00Z'),
      }),
    );
    expect(mailer.sendPasswordReset).toHaveBeenCalledWith('joao@example.com', {
      brandName: 'Studio Ana',
      url: 'https://app.test/p/abc123abc123/aluno/redefinir-senha?token=tok',
    });
  });

  it.each([
    fakeStudent(),
    fakeStudent({ status: StudentStatus.SUSPENDED }),
    null,
  ])('sends nothing for %o', async (student) => {
    const { mailer, result } = forgot(student);

    await expect(result).resolves.toBeUndefined();
    expect(mailer.sendPasswordReset).not.toHaveBeenCalled();
  });

  it('never rejects, as nobody waits for it', async () => {
    await expect(
      forgot(active, { fails: true }).result,
    ).resolves.toBeUndefined();
  });
});

function reset({
  purpose = StudentLinkPurpose.PASSWORD_RESET,
  expiresAt = new Date(NOW.getTime() + 60_000),
  student = active as Student | null,
  blocked = false,
  consumed = true,
} = {}) {
  const students = {
    findById: vi.fn().mockResolvedValue(student),
    resetPassword: vi.fn().mockResolvedValue(consumed),
  };
  const links = {
    findByToken: vi.fn().mockResolvedValue({
      studentId: 's1',
      purpose,
      expiresAt,
      email: 'joao@example.com',
    }),
  };
  const service = new StudentPasswordResetService(
    { find: vi.fn().mockResolvedValue({ id: 'org' }) } as never,
    links as never,
    students as never,
    { hash: vi.fn().mockResolvedValue('hashed') } as never,
    { isOrganizationBlocked: vi.fn().mockResolvedValue(blocked) } as never,
  );
  return {
    students,
    links,
    result: service.execute('code', 'tok', 'senha-nova-123', NOW),
  };
}

describe('StudentPasswordResetService', () => {
  it('spends the link, changes the password and ends the sessions at once', async () => {
    const { students, result } = reset();

    await result;

    expect(students.resetPassword).toHaveBeenCalledWith(
      'org',
      's1',
      'tok',
      'hashed',
    );
  });

  it.each([
    ['an expired link', { expiresAt: NOW }],
    ['an invite', { purpose: StudentLinkPurpose.INVITE_EMAIL }],
    ['a student of another organization', { student: null }],
    [
      'a suspended student',
      { student: fakeStudent({ status: StudentStatus.SUSPENDED }) },
    ],
  ])('refuses %s', async (_label, options) => {
    const { students, result } = reset(options);

    await expect(result).rejects.toMatchObject({ errorCode: 'link_invalid' });
    expect(students.resetPassword).not.toHaveBeenCalled();
  });

  it('refuses a link that another request has just used', async () => {
    const { result } = reset({ consumed: false });

    await expect(result).rejects.toMatchObject({ errorCode: 'link_invalid' });
  });

  it('keeps the link while the organization is blocked', async () => {
    const { students, result } = reset({ blocked: true });

    await expect(result).rejects.toMatchObject({
      errorCode: 'access_unavailable',
    });
    expect(students.resetPassword).not.toHaveBeenCalled();
  });
});
