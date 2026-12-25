import { describe, expect, it, vi } from 'vitest';
import { StudentStatus, type Student } from '@config/database/schema';
import { fakeStudent } from '../../tests/fakeStudent';
import { ResendInviteService } from '../resend.service';

const run = (student: Student | null, delivery = 'sent') => {
  const sendByEmail = vi.fn().mockResolvedValue(delivery);
  const service = new ResendInviteService(
    { findById: vi.fn().mockResolvedValue(student) } as never,
    { sendByEmail } as never,
  );
  return { sendByEmail, result: service.execute('org', 's1') };
};

describe('ResendInviteService', () => {
  it.each([
    ['sent', true],
    ['failed', false],
  ])('reports a delivery that was %s', async (delivery, inviteSent) => {
    await expect(run(fakeStudent(), delivery).result).resolves.toEqual({
      inviteSent,
    });
  });

  it('asks to wait after a recent invite', async () => {
    await expect(run(fakeStudent(), 'too_soon').result).rejects.toMatchObject({
      status: 429,
      errorCode: 'invite_too_soon',
    });
  });

  it.each([StudentStatus.ACTIVE, StudentStatus.SUSPENDED])(
    'refuses a student that is %s',
    async (status) => {
      const { result, sendByEmail } = run(fakeStudent({ status }));

      await expect(result).rejects.toMatchObject({
        errorCode: 'student_status_conflict',
      });
      expect(sendByEmail).not.toHaveBeenCalled();
    },
  );

  it('does not find a student of another organization', async () => {
    await expect(run(null).result).rejects.toMatchObject({ status: 404 });
  });
});
