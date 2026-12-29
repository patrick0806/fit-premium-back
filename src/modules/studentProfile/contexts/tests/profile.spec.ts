import { describe, expect, it, vi } from 'vitest';
import { StudentStatus } from '@config/database/schema';
import { fakeStudent } from '@modules/students/contexts/tests/fakeStudent';
import { StudentContactService } from '../contact/contact.service';
import { StudentProfileService } from '../me/me.service';

const principal = { kind: 'student', id: 's1', organizationId: 'org', anamnesisOnly: false } as const;
const student = fakeStudent({
  status: StudentStatus.ACTIVE,
  password: 'hash',
  notes: 'private note',
});

function contact({
  valid = true,
  saved = student as unknown,
  noticeFails = false,
} = {}) {
  const students = {
    findById: vi.fn().mockResolvedValue(student),
    update: vi.fn().mockResolvedValue(saved),
  };
  const mailer = {
    sendContactChanged: vi.fn(async () => {
      if (noticeFails) throw new Error('refused');
    }),
  };
  const service = new StudentContactService(
    students as never,
    { verify: vi.fn().mockResolvedValue(valid) } as never,
    { of: vi.fn().mockResolvedValue({ brandName: 'Studio Ana' }) } as never,
    mailer as never,
  );
  const run = (email: string, phoneNumber: string | null) =>
    service.execute(principal, {
      email,
      phoneNumber,
      currentPassword: 'password',
    });
  return { students, mailer, run };
}

describe('student profile', () => {
  it('never carries the note or the password', async () => {
    const legal = { pending: vi.fn().mockResolvedValue([]) };
    const service = new StudentProfileService(
      {
        findById: vi.fn().mockResolvedValue(student),
        update: vi.fn(),
      } as never,
      {
        findById: vi.fn().mockResolvedValue({ slug: 'abc' }),
      } as never,
      legal as never,
      { list: vi.fn().mockResolvedValue([{ answeredAt: null }]) } as never,
      {
        findByOrganizationId: vi.fn().mockResolvedValue({
          page: { content: { contact: { whatsapp: '11987654321' } } },
        }),
      } as never,
      {
        scheduledFor: vi.fn().mockResolvedValue(new Date('2027-01-03T12:00:00Z')),
      } as never,
    );

    await expect(service.execute(principal)).resolves.toEqual({
      name: 'João Lima',
      email: 'joao@example.com',
      phoneNumber: '11987654321',
      slug: 'abc',
      pendingDocuments: [],
      anamnesisOnly: false,
      anamnesisPending: true,
      closingOn: '2027-01-03T12:00:00.000Z',
      coachWhatsapp: '11987654321',
    });
    expect(legal.pending).toHaveBeenCalledWith({ studentId: 's1' });
  });

  it('renames only inside the organization of the session', async () => {
    const students = { update: vi.fn() };
    const service = new StudentProfileService(
      students as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
    );

    await service.rename(principal, 'João Souza');

    expect(students.update).toHaveBeenCalledWith('org', 's1', {
      name: 'João Souza',
    });
  });

  it.each([
    ['student', null, { slug: 'abc' }],
    ['organization', student, null],
  ])('answers not found without the %s', async (_, found, organization) => {
    const service = new StudentProfileService(
      { findById: vi.fn().mockResolvedValue(found) } as never,
      { findById: vi.fn().mockResolvedValue(organization) } as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
    );

    await expect(service.execute(principal)).rejects.toMatchObject({
      status: 404,
    });
  });

  it('ends the reset links of a previous email only', async () => {
    const { students, run } = contact();

    await run('novo@example.com', null);
    await run('joao@example.com', '21987654321');

    expect(students.update.mock.calls.map((call) => call[3])).toEqual([
      { removePurposes: ['PASSWORD_RESET'], endSessions: true },
      { removePurposes: [], endSessions: true },
    ]);
  });

  it('warns the previous address in the brand of the personal', async () => {
    const { mailer, run } = contact();

    await expect(run('novo@example.com', '11987654321')).resolves.toBe(true);

    expect(mailer.sendContactChanged).toHaveBeenCalledWith(
      'joao@example.com',
      { brandName: 'Studio Ana' },
      { emailChanged: true, phoneChanged: false },
    );
  });

  it('ends no session and warns nobody when nothing changes', async () => {
    const { students, mailer, run } = contact();

    await expect(run('joao@example.com', '11987654321')).resolves.toBe(false);

    expect(students.update.mock.calls[0][3]).toMatchObject({
      endSessions: false,
    });
    expect(mailer.sendContactChanged).not.toHaveBeenCalled();
  });

  it('keeps the change when the notice cannot be sent', async () => {
    const { run } = contact({ noticeFails: true });

    await expect(run('novo@example.com', null)).resolves.toBe(true);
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
