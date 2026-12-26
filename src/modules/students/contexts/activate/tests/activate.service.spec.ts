import { describe, expect, it, vi } from 'vitest';
import {
  Plan,
  StudentLinkPurpose,
  StudentStatus,
  SubscriptionStatus,
  type Student,
} from '@config/database/schema';
import { LEGAL_VERSIONS } from '@shared/constants/legal';
import { fakeStudent } from '../../tests/fakeStudent';
import { ActivateStudentService } from '../activate.service';

const NOW = new Date('2026-03-01T10:00:00Z');
const input = {
  accessCode: 'abc123abc123',
  token: 'tok',
  password: 'senha-forte-123',
  termsVersion: LEGAL_VERSIONS.TERMS,
  privacyVersion: LEGAL_VERSIONS.PRIVACY_POLICY,
};

function setup({
  purpose = StudentLinkPurpose.INVITE_EMAIL,
  expiresAt = new Date(NOW.getTime() + 60_000),
  email = 'joao@example.com',
  organization = { id: 'org' } as object | null,
  student = fakeStudent() as Student | null,
  activeStudents = 0,
  studentLimit = 10,
  blocked = false,
  consumed = true,
} = {}) {
  const seats = {
    subscription: { plan: Plan.BASIC, status: SubscriptionStatus.ACTIVE },
    activeStudents,
    studentLimit,
    findStudent: vi.fn().mockResolvedValue(student),
    consumeLink: vi.fn().mockResolvedValue(consumed),
    removeInvites: vi.fn(),
    acceptLegal: vi.fn(),
    activate: vi.fn().mockResolvedValue(student),
  };
  const repository = {
    findById: vi.fn().mockResolvedValue(student),
    withSeatLock: vi.fn((_org, work) => work(seats)),
  };
  const service = new ActivateStudentService(
    { find: vi.fn().mockResolvedValue(organization) } as never,
    {
      findByToken: vi
        .fn()
        .mockResolvedValue({ studentId: 's1', purpose, expiresAt, email }),
    } as never,
    repository as never,
    { hash: vi.fn().mockResolvedValue('hashed') } as never,
    {
      isOrganizationBlocked: vi.fn(),
      isBlocked: vi.fn().mockReturnValue(blocked),
    } as never,
  );
  return {
    seats,
    repository,
    run: (changes: object = {}) =>
      service.execute({ ...input, ...changes }, NOW),
  };
}

describe('ActivateStudentService', () => {
  it.each([
    StudentLinkPurpose.INVITE_EMAIL,
    StudentLinkPurpose.INVITE_WHATSAPP,
  ])('activates with the invite of %s, ending the others', async (purpose) => {
    const { seats, repository, run } = setup({ purpose });

    await run();

    expect(repository.findById).toHaveBeenCalledWith('org', 's1');
    expect(seats.consumeLink).toHaveBeenCalledWith('tok');
    expect(seats.removeInvites).toHaveBeenCalledWith('s1');
    expect(seats.activate).toHaveBeenCalledWith('s1', 'hashed');
  });

  it.each([
    ['an unknown address', { organization: null }],
    ['an expired link', { expiresAt: NOW }],
    ['a reset link', { purpose: StudentLinkPurpose.PASSWORD_RESET }],
    ['a student of another organization', { student: null }],
    ['a previous email', { email: 'antigo@example.com' }],
    [
      'an activated student',
      { student: fakeStudent({ status: StudentStatus.ACTIVE }) },
    ],
    ['a link just used', { consumed: false }],
  ])('refuses %s as an invalid link', async (_label, options) => {
    const { seats, run } = setup(options);

    await expect(run()).rejects.toMatchObject({
      status: 400,
      errorCode: 'link_invalid',
    });
    expect(seats.activate).not.toHaveBeenCalled();
  });

  it('records the acceptance of both documents with the activation', async () => {
    const { seats, run } = setup();

    await run();

    expect(seats.acceptLegal).toHaveBeenCalledWith(
      's1',
      [
        { document: 'TERMS', version: LEGAL_VERSIONS.TERMS },
        { document: 'PRIVACY_POLICY', version: LEGAL_VERSIONS.PRIVACY_POLICY },
      ],
      NOW,
    );
  });

  it.each(['termsVersion', 'privacyVersion'])(
    'keeps the link with an outdated %s',
    async (field) => {
      const { seats, run } = setup();

      await expect(run({ [field]: '2020-01-01' })).rejects.toMatchObject({
        status: 409,
        errorCode: 'legal_outdated',
      });
      expect(seats.consumeLink).not.toHaveBeenCalled();
      expect(seats.acceptLegal).not.toHaveBeenCalled();
    },
  );

  it.each([10, 30, 80])('takes the last of %i seats', async (studentLimit) => {
    const { seats, run } = setup({
      studentLimit,
      activeStudents: studentLimit - 1,
    });

    await run();
    expect(seats.activate).toHaveBeenCalled();
  });

  it.each([
    { activeStudents: 10 },
    { activeStudents: 80, studentLimit: 80 },
    { blocked: true },
  ])('keeps the link with %o', async (options) => {
    const { seats, run } = setup(options);

    await expect(run()).rejects.toMatchObject({
      status: 403,
      errorCode: 'access_unavailable',
    });
    expect(seats.consumeLink).not.toHaveBeenCalled();
  });
});
