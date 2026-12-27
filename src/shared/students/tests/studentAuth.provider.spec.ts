import { describe, expect, it, vi } from 'vitest';
import { StudentStatus } from '@config/database/schema';
import { StudentAuthProvider } from '../studentAuth.provider';

function build(student: unknown) {
  const students = { findForSession: vi.fn().mockResolvedValue(student) };
  const registry = { registerProvider: vi.fn() };
  const config = {
    getOrThrow: (name: string) =>
      name === 'APP_URL'
        ? 'http://localhost:3000'
        : 'a-secret-of-at-least-32-bytes-long!',
  };
  const provider = new StudentAuthProvider(
    students as never,
    registry as never,
    config as never,
  );
  const validate = (claims: object) =>
    (provider as unknown as { validate(c: object): Promise<unknown> }).validate(
      claims,
    );
  return { provider, students, registry, validate };
}

const student = (status: StudentStatus) => ({
  id: 's1',
  organizationId: 'org',
  status,
  password: 'hash',
  notes: 'private',
});

describe('StudentAuthProvider', () => {
  it('registers after the owner provider', () => {
    const { provider, registry } = build(null);

    expect(registry.registerProvider).toHaveBeenCalledWith(provider, {
      order: 1,
    });
  });

  it('identifies an active student and nothing else of them', async () => {
    const { validate } = build(student(StudentStatus.ACTIVE));

    await expect(validate({ sub: 'student:s1' })).resolves.toEqual({
      kind: 'student',
      id: 's1',
      organizationId: 'org', anamnesisOnly: false,
    });
  });

  it.each([
    student(StudentStatus.SUSPENDED),
    student(StudentStatus.PENDING),
    null,
  ])('refuses %o even with a valid token', async (record) => {
    const { validate } = build(record);

    await expect(validate({ sub: 'student:s1' })).resolves.toBeNull();
  });

  it('refuses the subject of an owner without any query', async () => {
    const { validate, students } = build(null);

    await expect(validate({ sub: 'u1' })).resolves.toBeNull();
    expect(students.findForSession).not.toHaveBeenCalled();
  });
});
