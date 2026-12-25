import { describe, expect, it, vi } from 'vitest';
import { SignUpController } from '../signUp.controller';

describe('SignUpController', () => {
  const body = {
    name: 'Ana Souza',
    barbershopName: 'Barbearia Ana',
    email: 'ana@example.com',
    password: 'senha-forte-123',
    termsAccepted: true as const,
    termsVersion: '2026-12-24',
    privacyAcknowledged: true as const,
    privacyVersion: '2026-12-24',
  };

  function build(sendImpl: () => Promise<unknown>) {
    const signUpService = {
      execute: vi.fn().mockResolvedValue({
        user: { id: 'user-1', email: body.email, name: body.name },
      }),
    };
    const tokenService = {
      issue: vi.fn().mockResolvedValue({ accessToken: 'at', expiresIn: 900, refreshToken: 'rt' }),
    };
    const emailVerification = { send: vi.fn().mockImplementation(sendImpl) };
    const reply = { setCookie: vi.fn() };
    const controller = new SignUpController(
      signUpService as never,
      tokenService as never,
      emailVerification as never,
    );
    return { controller, reply, tokenService };
  }

  it('returns the access token, sets the refresh cookie and reports the email as sent', async () => {
    const { controller, reply } = build(async () => undefined);

    const response = await controller.signUp(body, reply as never);

    expect(response).toEqual({ accessToken: 'at', expiresIn: 900, verificationEmailSent: true });
    expect(reply.setCookie).toHaveBeenCalledWith('__Host-refresh', 'rt', expect.objectContaining({ httpOnly: true }));
  });

  it('keeps the account and reports verificationEmailSent false when the mail fails', async () => {
    const { controller, reply } = build(async () => {
      throw new Error('provider down');
    });

    const response = await controller.signUp(body, reply as never);

    expect(response.verificationEmailSent).toBe(false);
    expect(response.accessToken).toBe('at');
  });

  it('never exposes a password or hash in the response', async () => {
    const { controller, reply } = build(async () => undefined);

    const response = await controller.signUp(body, reply as never);

    expect(JSON.stringify(response)).not.toMatch(/password|hash/i);
  });
});
