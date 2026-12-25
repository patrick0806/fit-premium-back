import { describe, expect, it, vi } from 'vitest';
import { StudentStatus, type Student } from '@config/database/schema';
import { fakeStudent } from '@modules/students/contexts/tests/fakeStudent';
import { StudentRefreshService } from '../refresh/refresh.service';
import { StudentSignInService } from '../signIn/signIn.service';

const active = fakeStudent({ status: StudentStatus.ACTIVE, password: 'h' });

function signIn(
  student: Student | null,
  { valid = true, organization = { id: 'org' } as object | null } = {},
) {
  const students = {
    findByLogin: vi.fn().mockResolvedValue(student),
    updatePassword: vi.fn(),
  };
  const hasher = {
    verify: vi.fn().mockResolvedValue(valid),
    needsRehash: vi.fn().mockReturnValue(true),
    hash: vi.fn().mockResolvedValue('new'),
  };
  const service = new StudentSignInService(
    { findOpen: vi.fn().mockResolvedValue(organization) } as never,
    students as never,
    hasher as never,
  );
  return {
    students,
    hasher,
    result: service.execute('code', '11987654321', 'password'),
  };
}

describe('StudentSignInService', () => {
  it('signs in an active student of the organization of the address', async () => {
    const { students, result } = signIn(active);

    await expect(result).resolves.toBe(active);
    expect(students.findByLogin).toHaveBeenCalledWith('org', '11987654321');
    expect(students.updatePassword).toHaveBeenCalledWith('org', 's1', 'new');
  });

  it.each([
    ['an unknown account', null, true],
    ['a wrong password', active, false],
    ['a pending invite', fakeStudent(), true],
    [
      'a suspended student with a wrong password',
      fakeStudent({ status: StudentStatus.SUSPENDED }),
      false,
    ],
  ])('gives %s the same refusal', async (_label, student, valid) => {
    const { hasher, result } = signIn(student, { valid });

    await expect(result).rejects.toMatchObject({
      status: 401,
      message: 'Invalid credentials',
    });
    expect(hasher.verify).toHaveBeenCalled();
  });

  it('tells the suspension to who knows the password', async () => {
    const suspended = fakeStudent({ status: StudentStatus.SUSPENDED });

    await expect(signIn(suspended).result).rejects.toMatchObject({
      errorCode: 'student_suspended',
    });
  });

  it('answers a closed address without looking for accounts', async () => {
    const { students, result } = signIn(active, { organization: null });

    await expect(result).rejects.toMatchObject({
      errorCode: 'access_unavailable',
    });
    expect(students.findByLogin).not.toHaveBeenCalled();
  });
});

describe('StudentRefreshService', () => {
  const run = (sub: string, student: unknown) => {
    const payload = Buffer.from(JSON.stringify({ sub })).toString('base64url');
    const pair = { accessToken: `h.${payload}.s`, refreshToken: 'next' };
    const tokens = {
      refresh: vi.fn().mockResolvedValue(pair),
      revoke: vi.fn(),
    };
    const service = new StudentRefreshService(
      tokens as never,
      { findForSession: vi.fn().mockResolvedValue(student) } as never,
    );
    return { tokens, pair, result: service.execute('current') };
  };

  it('rotates for an active student', async () => {
    const { pair, result } = run('student:s1', active);

    await expect(result).resolves.toBe(pair);
  });

  it.each([
    ['student:s1', fakeStudent({ status: StudentStatus.SUSPENDED })],
    ['student:s1', null],
    ['owner-id', active],
  ])('ends the session of %s', async (sub, student) => {
    const { tokens, result } = run(sub, student);

    await expect(result).rejects.toThrow();
    expect(tokens.revoke).toHaveBeenCalledWith('next');
  });
});
