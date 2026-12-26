import { describe, expect, it, vi, beforeEach } from 'vitest';
import { RefreshTokenError } from '@nestjs/authentication';
import { RefreshService } from '../refresh.service';

const payload = Buffer.from(JSON.stringify({ sub: 'user-1' })).toString(
  'base64url',
);
const pair = {
  accessToken: `header.${payload}.signature`,
  refreshToken: 'next',
  expiresIn: 900,
};

describe('RefreshService', () => {
  const tokens = { refresh: vi.fn(), revoke: vi.fn() };
  const users = { findById: vi.fn() };
  const service = new RefreshService(tokens as never, users as never);

  beforeEach(() => {
    vi.resetAllMocks();
    tokens.refresh.mockResolvedValue(pair);
  });

  it('returns the rotated pair of an active account', async () => {
    users.findById.mockResolvedValue({
      id: 'user-1',
      isActive: true,
      role: 'USER',
    });

    await expect(service.execute('current')).resolves.toEqual(pair);
    expect(users.findById).toHaveBeenCalledWith('user-1');
    expect(tokens.revoke).not.toHaveBeenCalled();
  });

  it('refuses the token of a student without looking for an account', async () => {
    const student = Buffer.from(JSON.stringify({ sub: 'student:s1' })).toString(
      'base64url',
    );
    tokens.refresh.mockResolvedValue({
      ...pair,
      accessToken: `header.${student}.signature`,
    });

    await expect(service.execute('current')).rejects.toBeInstanceOf(
      RefreshTokenError,
    );
    expect(users.findById).not.toHaveBeenCalled();
    expect(tokens.revoke).toHaveBeenCalledWith('next');
  });

  it.each([
    ['deactivated', { id: 'user-1', isActive: false }],
    ['removed', undefined],
    ['administrator', { id: 'user-1', isActive: true, role: 'ADMIN' }],
  ])('revokes and refuses a %s account', async (_label, user) => {
    users.findById.mockResolvedValue(user);

    await expect(service.execute('current')).rejects.toBeInstanceOf(
      RefreshTokenError,
    );
    expect(tokens.revoke).toHaveBeenCalledWith('next');
  });
});
