import { RefreshTokenError } from '@nestjs/authentication';
import { describe, expect, it, vi } from 'vitest';
import { AdminRefreshService } from '../refresh.service';

const NOW = new Date('2027-01-10T12:00:00Z');
const HOUR = 60 * 60 * 1000;
const access = (claims: object) =>
  `h.${Buffer.from(JSON.stringify(claims)).toString('base64url')}.s`;
const admin = { id: 'a1', isActive: true, role: 'ADMIN' };

function setup(user: object | undefined, claims: object) {
  const pair = { accessToken: access(claims), refreshToken: 'next', expiresIn: 900 };
  const tokens = { refresh: vi.fn().mockResolvedValue(pair), revoke: vi.fn() };
  const service = new AdminRefreshService(
    tokens as never,
    { findById: vi.fn().mockResolvedValue(user) } as never,
  );
  return { pair, tokens, run: () => service.execute('current', NOW) };
}

const signedIn = (hours: number) => ({
  sub: 'a1',
  adminSignedInAt: NOW.getTime() - hours * HOUR,
});

describe('AdminRefreshService', () => {
  it('renews an active administrator within 12 hours', async () => {
    const { run, pair, tokens } = setup(admin, signedIn(11));

    await expect(run()).resolves.toEqual(pair);
    expect(tokens.revoke).not.toHaveBeenCalled();
  });

  it.each([
    ['an expired session', admin, signedIn(12)],
    ['a token without the sign-in instant', admin, { sub: 'a1' }],
    ['a disabled administrator', { ...admin, isActive: false }, signedIn(1)],
    ['an owner', { ...admin, role: 'USER' }, signedIn(1)],
    ['a removed account', undefined, signedIn(1)],
    ['a student', admin, { ...signedIn(1), sub: 'student:s1' }],
  ])('revokes %s', async (_case, user, claims) => {
    const { run, tokens } = setup(user, claims);

    await expect(run()).rejects.toBeInstanceOf(RefreshTokenError);
    expect(tokens.revoke).toHaveBeenCalledWith('next');
  });
});
