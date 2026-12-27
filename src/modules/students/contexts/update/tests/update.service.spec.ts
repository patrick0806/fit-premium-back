import { describe, expect, it, vi } from 'vitest';
import { StudentStatus, type Student } from '@config/database/schema';
import { fakeStudent } from '../../tests/fakeStudent';
import { UpdateStudentService } from '../update.service';
import type { UpdateStudentDto } from '../update.schema';

const run = (
  changes: Partial<UpdateStudentDto>,
  {
    student = fakeStudent() as Student | null,
    saved = undefined as unknown,
  } = {},
) => {
  const update = vi
    .fn()
    .mockResolvedValue(saved === undefined ? student : saved);
  const sendByEmail = vi.fn().mockResolvedValue('sent');
  const service = new UpdateStudentService(
    { findById: vi.fn().mockResolvedValue(student), update } as never,
    { sendByEmail } as never,
  );
  return {
    update,
    sendByEmail,
    result: service.execute('org', 's1', changes as UpdateStudentDto),
  };
};

const active = fakeStudent({ status: StudentStatus.ACTIVE });

describe('UpdateStudentService', () => {
  it('cancels both invites and sends another for a new email', async () => {
    const { update, sendByEmail, result } = run({ email: 'novo@example.com' });

    await expect(result).resolves.toEqual({ inviteSent: true });
    expect(update).toHaveBeenCalledWith(
      'org',
      's1',
      { email: 'novo@example.com' },
      {
        onlyPending: true,
        removePurposes: [
          'INVITE_EMAIL',
          'INVITE_WHATSAPP',
          'ANAMNESIS_INVITE',
        ],
      },
    );
    expect(sendByEmail).toHaveBeenCalled();
  });

  it.each(['21987654321', null])(
    'cancels only the WhatsApp invite for the phone %s',
    async (phoneNumber) => {
      const { update, sendByEmail, result } = run({ phoneNumber });

      await expect(result).resolves.toEqual({});
      expect(update.mock.calls[0][3]).toEqual({
        onlyPending: true,
        removePurposes: ['INVITE_WHATSAPP', 'ANAMNESIS_INVITE'],
      });
      expect(sendByEmail).not.toHaveBeenCalled();
    },
  );

  it('changes the name of an active student, keeping the same contacts', async () => {
    const { update, result } = run(
      { name: 'João L.', email: active.email, phoneNumber: active.phoneNumber },
      { student: active },
    );

    await expect(result).resolves.toEqual({});
    expect(update.mock.calls[0][2]).toEqual({ name: 'João L.' });
  });

  it.each([{ email: 'novo@example.com' }, { phoneNumber: null }])(
    'leaves %o to the active student',
    async (changes) => {
      const { update, result } = run(changes, { student: active });

      await expect(result).rejects.toMatchObject({
        errorCode: 'student_contact_locked',
      });
      expect(update).not.toHaveBeenCalled();
    },
  );

  it.each([
    ['email', 'student_email_taken'],
    ['phone', 'student_phone_taken'],
    [null, 'student_contact_locked'],
  ])('answers the conflict when saving gives %s', async (saved, errorCode) => {
    const { sendByEmail, result } = run(
      { email: 'novo@example.com' },
      { saved },
    );

    await expect(result).rejects.toMatchObject({ status: 409, errorCode });
    expect(sendByEmail).not.toHaveBeenCalled();
  });

  it('writes nothing when nothing changed', async () => {
    const { update, result } = run({});

    await expect(result).resolves.toEqual({});
    expect(update).not.toHaveBeenCalled();
  });

  it('does not find a student of another organization', async () => {
    const { result } = run({ name: 'X Y' }, { student: null });

    await expect(result).rejects.toMatchObject({ status: 404 });
  });
});
