import { describe, expect, it, vi } from 'vitest';
import { JwtAuthProvider } from '../jwtAuth.provider';

describe('JwtAuthProvider.validate', () => {
  function build(user: unknown) {
    const users = { findById: vi.fn().mockResolvedValue(user) };
    const registry = { registerProvider: vi.fn() };
    const provider = new JwtAuthProvider(users as never, registry as never);
    return { provider, users, registry };
  }
  const validate = (provider: JwtAuthProvider, claims: object) =>
    (provider as unknown as { validate(c: object): Promise<unknown> }).validate(claims);

  it('registers itself as a credential provider', () => {
    const { provider, registry } = build(null);
    expect(registry.registerProvider).toHaveBeenCalledWith(provider);
  });

  it('returns the user without the password hash', async () => {
    const { provider } = build({ id: 'u1', name: 'Ana', password: 'hash', isActive: true });

    const user = await validate(provider, { sub: 'u1' });

    expect(user).toEqual({ id: 'u1', name: 'Ana', isActive: true });
  });

  it('refuses the token of a student without looking for an account', async () => {
    const { provider, users } = build(null);

    expect(await validate(provider, { sub: 'student:s1' })).toBeNull();
    expect(users.findById).not.toHaveBeenCalled();
  });

  it('refuses a deactivated account even with a valid token', async () => {
    const { provider } = build({ id: 'u1', password: 'hash', isActive: false });

    expect(await validate(provider, { sub: 'u1' })).toBeNull();
  });

  it('refuses a token whose user no longer exists, or a token without a subject', async () => {
    const { provider, users } = build(null);

    expect(await validate(provider, { sub: 'gone' })).toBeNull();
    expect(await validate(provider, {})).toBeNull();
    expect(users.findById).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['a fresh session', 60_000, false],
    ['a session of more than 12 hours', 12 * 60 * 60 * 1000, true],
  ])('handles an administrator with %s', async (_case, age, refused) => {
    const { provider } = build({ id: 'a1', password: 'hash', isActive: true, role: 'ADMIN' });

    const user = await validate(provider, { sub: 'a1', adminSignedInAt: Date.now() - age });

    expect(user === null).toBe(refused);
  });
});
