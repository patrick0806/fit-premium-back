import { MfaAlreadyEnrolledError } from '@nestjs/authentication';
import { describe, expect, it, vi } from 'vitest';
import { AdminSetupService } from '../setup.service';

const NOW = new Date('2027-01-10T12:00:00Z');
const admin = {
  id: 'a1',
  email: 'admin@example.com',
  mfaEnrollmentExpiresAt: new Date(NOW.getTime() + 60_000),
} as never;
const body = { code: '123456', password: 'a-password-of-my-own' };

function setup({ enrolled = false, reused = false, confirmed = true } = {}) {
  const users = {
    findById: vi.fn().mockResolvedValue({ password: 'temporary-hash' }),
    completeAdminSetup: vi.fn(),
  };
  const mfa = {
    enroll: vi.fn().mockResolvedValue({ secret: 'S', uri: 'otpauth://x' }),
    isEnrolled: vi.fn().mockResolvedValue(enrolled),
    confirm: vi.fn().mockResolvedValue(confirmed),
    generateRecoveryCodes: vi.fn().mockResolvedValue(['AAAAA-BBBBB']),
  };
  const tokens = { revokeAll: vi.fn() };
  const audit = { record: vi.fn() };
  const service = new AdminSetupService(
    users as never,
    {
      verify: vi.fn().mockResolvedValue(reused),
      hash: vi.fn().mockResolvedValue('new-hash'),
    } as never,
    mfa as never,
    tokens as never,
    audit as never,
  );
  return { service, users, mfa, tokens, audit };
}

describe('AdminSetupService', () => {
  it('answers the secret of the authenticator', async () => {
    const { service } = setup();

    await expect(service.enroll(admin, NOW)).resolves.toEqual({
      secret: 'S',
      uri: 'otpauth://x',
    });
  });

  it('refuses to replace a confirmed authenticator', async () => {
    const { service, mfa } = setup();
    mfa.enroll.mockRejectedValue(new MfaAlreadyEnrolledError('a1'));

    await expect(service.enroll(admin, NOW)).rejects.toMatchObject({
      errorCode: 'mfa_already_enrolled',
    });
  });

  it('confirms, keeps the own password and gives the codes once', async () => {
    const { service, users, tokens, audit } = setup();

    await expect(service.confirm(admin, body, NOW)).resolves.toEqual({
      recoveryCodes: ['AAAAA-BBBBB'],
    });
    expect(users.completeAdminSetup).toHaveBeenCalledWith('a1', 'new-hash');
    expect(tokens.revokeAll).toHaveBeenCalledWith('a1');
    expect(audit.record).toHaveBeenCalledWith({
      actorUserId: 'a1',
      actorOrigin: 'admin',
      action: 'admin.mfa_enrolled',
    });
  });

  it.each([
    [{ enrolled: true }, 'mfa_already_enrolled'],
    [{ reused: true }, 'password_reused'],
    [{ confirmed: false }, 'code_invalid'],
  ])('changes nothing with %o', async (options, errorCode) => {
    const { service, users, audit } = setup(options);

    await expect(service.confirm(admin, body, NOW)).rejects.toMatchObject({
      errorCode,
    });
    expect(users.completeAdminSetup).not.toHaveBeenCalled();
    expect(audit.record).not.toHaveBeenCalled();
  });

  it.each([null, NOW])('refuses a setup window of %s', async (expires) => {
    const { service, mfa } = setup();
    const late = { id: 'a1', mfaEnrollmentExpiresAt: expires } as never;

    for (const attempt of [
      () => service.enroll(late, NOW),
      () => service.confirm(late, body, NOW),
    ]) {
      await expect(attempt()).rejects.toMatchObject({
        errorCode: 'enrollment_expired',
      });
    }
    expect(mfa.enroll).not.toHaveBeenCalled();
    expect(mfa.confirm).not.toHaveBeenCalled();
  });
});
