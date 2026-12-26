import { Logger } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { StudentStatus, type Student } from '@config/database/schema';
import { AREA, fakeStudent } from '../../tests/fakeStudent';
import { WhatsappInviteService } from '../whatsapp.service';

const run = (student: Student | null) => {
  const issue = vi.fn().mockResolvedValue('tok');
  const service = new WhatsappInviteService(
    { findById: vi.fn().mockResolvedValue(student) } as never,
    { of: vi.fn().mockResolvedValue(AREA) } as never,
    { issue } as never,
  );
  return {
    issue,
    result: service.execute('org', 's1', new Date('2026-03-01T10:00:00Z')),
  };
};

describe('WhatsappInviteService', () => {
  it('returns the message with brand, link and deadline', async () => {
    const log = vi.spyOn(Logger.prototype, 'log');
    const { issue, result } = run(fakeStudent());
    const invite = await result;

    expect(invite.phoneNumber).toBe('11987654321');
    expect(invite.message).toContain('Studio Ana');
    expect(invite.message).toContain('/convite?token=tok');
    expect(invite.message).toContain('24 horas');
    expect(invite.message).not.toContain('Premium Fit');
    // Its own channel, with no interval: the email link stays.
    expect(issue.mock.calls[0]).toEqual([
      expect.objectContaining({ purpose: 'INVITE_WHATSAPP' }),
    ]);
    expect(log).not.toHaveBeenCalled();
  });

  it.each([
    [fakeStudent({ phoneNumber: null }), 'student_phone_required'],
    [fakeStudent({ status: StudentStatus.ACTIVE }), 'student_status_conflict'],
  ])('creates no link for %o', async (student, errorCode) => {
    const { issue, result } = run(student);

    await expect(result).rejects.toMatchObject({ status: 409, errorCode });
    expect(issue).not.toHaveBeenCalled();
  });

  it('does not find a student of another organization', async () => {
    await expect(run(null).result).rejects.toMatchObject({ status: 404 });
  });
});
