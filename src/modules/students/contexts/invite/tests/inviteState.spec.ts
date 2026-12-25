import { describe, expect, it } from 'vitest';
import {
  StudentLinkPurpose,
  StudentStatus,
  type StudentLink,
} from '@config/database/schema';
import { fakeStudent } from '../../tests/fakeStudent';
import { inviteOf } from '../inviteState';

const NOW = new Date('2026-03-01T10:00:00Z');

const link = (
  purpose: StudentLinkPurpose,
  expiresInMinutes: number,
  email = 'joao@example.com',
): StudentLink => ({
  id: purpose,
  studentId: 's1',
  purpose,
  email,
  createdAt: NOW,
  expiresAt: new Date(NOW.getTime() + expiresInMinutes * 60_000),
});

const stateOf = (...links: StudentLink[]) =>
  inviteOf(fakeStudent(), links, NOW)?.state;

describe('inviteOf', () => {
  it('reads not sent, valid and expired over both channels', () => {
    expect(stateOf()).toBe('NOT_SENT');
    expect(
      stateOf(
        link(StudentLinkPurpose.INVITE_EMAIL, -1),
        link(StudentLinkPurpose.INVITE_WHATSAPP, 1),
      ),
    ).toBe('VALID');
    expect(stateOf(link(StudentLinkPurpose.INVITE_EMAIL, -1))).toBe('EXPIRED');
  });

  it('ignores a link to a previous email and other purposes', () => {
    expect(
      stateOf(
        link(StudentLinkPurpose.INVITE_EMAIL, 60, 'antigo@example.com'),
        link(StudentLinkPurpose.PASSWORD_RESET, 60),
      ),
    ).toBe('NOT_SENT');
  });

  it('has no invite once the student is not pending', () => {
    const student = fakeStudent({ status: StudentStatus.ACTIVE });

    expect(inviteOf(student, [], NOW)).toBeNull();
  });
});
