import { AuthenticationError } from '@nestjs/authentication';
import { describe, expect, it, vi } from 'vitest';
import { AdminSignInService } from '../signIn.service';

const NOW = new Date('2027-01-10T12:00:00Z');
const later = new Date(NOW.getTime() + 60_000);
const tokens = { accessToken: 'access', refreshToken: 'refresh', expiresIn: 900 };

function setup({
  user = {} as object | null,
  valid = true,
  enrolled = true,
  issue = vi.fn().mockResolvedValue(tokens),
} = {}) {
  const found = user && {
    id: 'a1',
    password: 'hash',
    isActive: true,
    role: 'ADMIN',
    mfaEnrollmentExpiresAt: later,
    ...user,
  };
  const tokenService = { issue, revoke: vi.fn() };
  const audit = { record: vi.fn() };
  const service = new AdminSignInService(
    { findByEmail: vi.fn().mockResolvedValue(found) } as never,
    { verify: vi.fn().mockResolvedValue(valid) } as never,
    { isEnrolled: vi.fn().mockResolvedValue(enrolled) } as never,
    tokenService as never,
    audit as never,
  );
  const run = (extra: object = {}) =>
    service.execute(
      { email: 'admin@example.com', password: 'password', ...extra },
      NOW,
    );
  const actions = () => audit.record.mock.calls.map(([event]) => event.action);
  return { run, tokenService, audit, actions };
}

describe('AdminSignInService', () => {
  it('starts a session with the second factor and records it', async () => {
    const { run, tokenService, actions } = setup();

    await expect(run({ code: '123456' })).resolves.toEqual({
      setupRequired: false,
      ...tokens,
    });
    expect(tokenService.issue).toHaveBeenCalledWith('a1', {
      method: 'password',
      claims: { adminSignedInAt: NOW.getTime() },
      secondFactor: { code: '123456', recoveryCode: undefined },
    });
    expect(actions()).toEqual(['admin.sign_in']);
  });

  it('records the use of a recovery code, never the code', async () => {
    const { run, audit, actions } = setup();

    await run({ recoveryCode: 'ABCDE-FGHJK' });

    expect(actions()).toEqual(['admin.recovery_code_used', 'admin.sign_in']);
    expect(JSON.stringify(audit.record.mock.calls)).not.toMatch(
      /ABCDE|password|hash/,
    );
  });

  it.each([
    ['an unknown email', { user: null }, []],
    ['an owner', { user: { role: 'USER' } }, []],
    ['a wrong password', { valid: false }, ['admin.sign_in_refused']],
    ['a disabled account', { user: { isActive: false } }, ['admin.sign_in_refused']],
  ])('answers %s the same way', async (_case, options, recorded) => {
    const { run, tokenService, actions } = setup(options);

    await expect(run()).rejects.toMatchObject({
      status: 401,
      message: 'Invalid credentials',
    });
    expect(tokenService.issue).not.toHaveBeenCalled();
    expect(actions()).toEqual(recorded);
  });

  it.each([
    ['asks for the code, without recording a refusal', {}, []],
    ['records a wrong code', { code: '000000' }, ['admin.sign_in_refused']],
  ])('%s', async (_case, extra, recorded) => {
    const refusal = new AuthenticationError('x', { code: 'mfa_required' });
    const { run, actions } = setup({ issue: vi.fn().mockRejectedValue(refusal) });

    await expect(run(extra)).rejects.toBe(refusal);
    expect(actions()).toEqual(recorded);
  });

  it('gives only a short access to set up the authenticator', async () => {
    const { run, tokenService, actions } = setup({ enrolled: false });

    await expect(run()).resolves.toEqual({
      setupRequired: true,
      accessToken: 'access',
      expiresIn: 900,
    });
    expect(tokenService.issue).toHaveBeenCalledWith('a1', { method: 'password' });
    expect(tokenService.revoke).toHaveBeenCalledWith('refresh');
    expect(actions()).toEqual([]);
  });

  it.each([null, NOW])('refuses a setup window of %s', async (expires) => {
    const { run, tokenService } = setup({
      enrolled: false,
      user: { mfaEnrollmentExpiresAt: expires },
    });

    await expect(run()).rejects.toMatchObject({
      errorCode: 'enrollment_expired',
    });
    expect(tokenService.issue).not.toHaveBeenCalled();
  });
});
