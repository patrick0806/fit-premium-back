import { describe, expect, it, vi } from 'vitest';
import { StudentStatus } from '@config/database/schema';
import { fakeStudent } from '@modules/students/contexts/tests/fakeStudent';
import { StudentContactService } from '../contact/contact.service';
import { StudentProfileService } from '../me/me.service';

const principal = { kind: 'student', id: 's1', organizationId: 'org' } as const;
const student = fakeStudent({
  status: StudentStatus.ACTIVE,
  password: 'hash',
  notes: 'private note',
});

function contact({ valid = true, saved = student as unknown } = {}) {
  const students = {
    findById: vi.fn().mockResolvedValue(student),
    update: vi.fn().mockResolvedValue(saved),
  };
  const service = new StudentContactService(
    students as never,
    { verify: vi.fn().mockResolvedValue(valid) } as never,
  );
  const run = (email: string, phoneNumber: string | null) =>
    service.execute(principal, {
      email,
      phoneNumber,
      currentPassword: 'password',
    });
  return { students, run };
}

describe('student profile', () => {
  it('never carries the note or the password', async () => {
    const service = new StudentProfileService(
      {
        findById: vi.fn().mockResolvedValue(student),
        update: vi.fn(),
      } as never,
      {
        findById: vi.fn().mockResolvedValue({ studentAccessCode: 'abc' }),
      } as never,
    );

    await expect(service.execute(principal)).resolves.toEqual({
      name: 'João Lima',
      email: 'joao@example.com',
      phoneNumber: '11987654321',
      accessCode: 'abc',
    });
  });

  it('ends the reset links of a previous email only', async () => {
    const { students, run } = contact();

    await run('novo@example.com', null);
    await run('joao@example.com', '21987654321');

    expect(students.update.mock.calls.map((call) => call[3])).toEqual([
      { removePurposes: ['PASSWORD_RESET'] },
      { removePurposes: [] },
    ]);
  });

  it('changes nothing with a wrong password', async () => {
    const { students, run } = contact({ valid: false });

    await expect(run('novo@example.com', null)).rejects.toMatchObject({
      status: 422,
      errorCode: 'password_incorrect',
    });
    expect(students.update).not.toHaveBeenCalled();
  });

  it.each([
    ['email', 'student_email_taken'],
    ['phone', 'student_phone_taken'],
  ])('refuses a repeated %s', async (saved, errorCode) => {
    const { run } = contact({ saved });

    await expect(run('novo@example.com', null)).rejects.toMatchObject({
      errorCode,
    });
  });
});
