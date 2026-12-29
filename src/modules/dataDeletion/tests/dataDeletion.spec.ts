import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DataDeletionMailer } from '@shared/mail/dataDeletion.mailer';
import {
  GRACE_PERIOD_MS,
  OrganizationDeletionRequestService,
} from '../contexts/organization/organizationDeletionRequest.service';
import { StudentSelfDeletionService } from '../contexts/student/studentSelfDeletion.service';

const requests = {
  scheduledFor: vi.fn(),
  schedule: vi.fn(),
  cancel: vi.fn(),
  ownerEmails: vi.fn(),
};
const exports = { organization: vi.fn(), student: vi.fn() };
const organizations = { findById: vi.fn() };
const users = { findById: vi.fn() };
const students = { findById: vi.fn(), delete: vi.fn() };
const hasher = { verify: vi.fn() };
const mailer = {
  scheduled: vi.fn(),
  canceled: vi.fn(),
  studentDeleted: vi.fn(),
  studentLeft: vi.fn(),
};

const owner = new OrganizationDeletionRequestService(
  requests as never,
  exports as never,
  organizations as never,
  users as never,
  hasher as never,
  mailer as never,
  { list: vi.fn().mockResolvedValue({ entries: [] }) } as never,
);
const self = new StudentSelfDeletionService(
  students as never,
  requests as never,
  exports as never,
  { of: vi.fn().mockResolvedValue({ brandName: 'Studio Ana' }) } as never,
  hasher as never,
  mailer as never,
);
const principal = {
  kind: 'student',
  id: 's1',
  organizationId: 'org',
  anamnesisOnly: false,
} as const;
const body = { currentPassword: 'secret', organizationName: 'Studio Ana' };
const now = new Date('2026-12-27T12:00:00Z');

beforeEach(() => {
  vi.clearAllMocks();
  hasher.verify.mockResolvedValue(true);
  users.findById.mockResolvedValue({ password: 'hash' });
  organizations.findById.mockResolvedValue({ name: 'Studio Ana' });
  requests.ownerEmails.mockResolvedValue(['ana@example.com']);
  requests.schedule.mockResolvedValue(true);
  requests.scheduledFor.mockResolvedValue(null);
  students.findById.mockResolvedValue({
    name: 'Lia',
    email: 'lia@example.com',
    password: 'hash',
  });
  students.delete.mockResolvedValue(true);
});

describe('deletion asked by the owner', () => {
  it('schedules seven days ahead and tells the owner', async () => {
    const at = new Date(now.getTime() + GRACE_PERIOD_MS);

    await owner.schedule('org', 'u1', body, now);

    expect(requests.schedule).toHaveBeenCalledWith('org', at);
    expect(mailer.scheduled).toHaveBeenCalledWith(['ana@example.com'], at);
  });

  it('does not tell twice when already scheduled', async () => {
    requests.schedule.mockResolvedValue(false);

    await owner.schedule('org', 'u1', body, now);

    expect(mailer.scheduled).not.toHaveBeenCalled();
  });

  it.each([
    ['password_incorrect', false, 'Studio Ana'],
    ['organization_name_mismatch', true, 'studio ana'],
  ])('refuses with %s', async (errorCode, valid, organizationName) => {
    hasher.verify.mockResolvedValue(valid);

    await expect(
      owner.schedule('org', 'u1', { ...body, organizationName }, now),
    ).rejects.toMatchObject({ response: { errorCode } });
    expect(requests.schedule).not.toHaveBeenCalled();
  });

  it('refuses an account that no longer exists', async () => {
    users.findById.mockResolvedValue(null);

    await expect(owner.export('org', 'u1', 'secret')).rejects.toMatchObject({
      status: 401,
    });
  });

  it.each([
    [true, 1],
    [false, 0],
  ])('tells of a cancellation that happened: %s', async (done, mails) => {
    requests.cancel.mockResolvedValue(done);

    await owner.cancel('org');

    expect(mailer.canceled).toHaveBeenCalledTimes(mails);
  });

  it('counts what would be erased', async () => {
    exports.organization.mockResolvedValue({
      organization: { name: 'Studio Ana' },
      students: [{ sessions: [1, 2] }, { sessions: [3] }],
    });

    await expect(owner.preview('org')).resolves.toEqual({
      name: 'Studio Ana',
      students: 2,
      sessions: 3,
      files: 0,
    });
  });
});

describe('deletion and copy asked by the student', () => {
  it('erases at once and tells both', async () => {
    await self.delete(principal, 'secret');

    expect(students.delete).toHaveBeenCalledWith('org', 's1', {
      askedByStudent: true,
    });
    expect(mailer.studentDeleted).toHaveBeenCalledWith(
      'lia@example.com',
      { brandName: 'Studio Ana' },
    );
    expect(mailer.studentLeft).toHaveBeenCalledWith(['ana@example.com'], 'Lia');
  });

  it('erases nothing with a wrong password', async () => {
    hasher.verify.mockResolvedValue(false);

    await expect(self.delete(principal, 'wrong')).rejects.toMatchObject({
      status: 422,
    });
    expect(students.delete).not.toHaveBeenCalled();
  });

  it('answers not found when erased meanwhile', async () => {
    students.delete.mockResolvedValue(false);

    await expect(self.delete(principal, 'secret')).rejects.toMatchObject({
      status: 404,
    });
    expect(mailer.studentLeft).not.toHaveBeenCalled();
  });

  it('leaves the note of the personal out of the copy', async () => {
    exports.student.mockResolvedValue({
      name: 'Lia',
      internalNoteOfTheCoach: 'private',
    });

    const copy = await self.export(principal, 'secret');

    expect(copy).toMatchObject({ id: 's1', name: 'Lia' });
    expect(JSON.stringify(copy)).not.toContain('private');
  });

  it.each(['student', 'data'])('answers not found without the %s', async (of) => {
    if (of === 'student') students.findById.mockResolvedValue(null);
    exports.student.mockResolvedValue(null);

    await expect(self.export(principal, 'secret')).rejects.toMatchObject({
      status: 404,
    });
  });
});

describe('notices', () => {
  it('records a failure and never throws', async () => {
    const send = vi.fn().mockRejectedValue(new Error('refused'));
    const notices = new DataDeletionMailer(
      { send } as never,
      {
        get: () => '',
        getOrThrow: () => 'Premium Fit <no@premiumfit.test>',
      } as never,
      { load: vi.fn() } as never,
    );

    await notices.done(['ana@example.com', 'bia@example.com']);
    await notices.studentDeleted('lia@example.com', { brandName: 'Studio Ana' });

    expect(send).toHaveBeenCalledTimes(3);
  });
});
