import { Logger, type LoggerService } from '@nestjs/common';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createTestApp, PASSWORD, type TestApp } from './support/app';

const lines: string[] = [];
const record = (...parts: unknown[]) => {
  lines.push(parts.map((p) => (p instanceof Error ? p.stack : JSON.stringify(p))).join(' '));
};
const capture: LoggerService = {
  log: record,
  error: record,
  warn: record,
  debug: record,
  verbose: record,
  fatal: record,
};

let api: TestApp;
beforeAll(async () => {
  api = await createTestApp();
  Logger.overrideLogger(capture);
  for (const method of ['log', 'info', 'warn', 'error', 'debug'] as const) {
    vi.spyOn(console, method).mockImplementation(record);
  }
  await api.reset();
});
afterAll(async () => {
  vi.restoreAllMocks();
  await api.close();
});

describe('logs of authentication', () => {
  it('never contain password, token or single-use link', async () => {
    const newPassword = 'another-password-456';
    const post = (path: string, body: object) => api.request('POST', path, { body });

    const owner = await api.createOwner({}, false);
    await post('/auth/sign-up', api.signUpBody()); // duplicate
    await post('/auth/sign-up', api.signUpBody({ password: 'short7!' })); // invalid
    const signedIn = await post('/auth/sign-in', { email: owner.email, password: PASSWORD });
    await post('/auth/sign-in', { email: owner.email, password: 'wrong-secret-789' });
    const verifyToken = await api.linkToken(owner.email, '/verificar-email');
    await post('/auth/mail/verify', { token: verifyToken });
    await post('/auth/mail/verify', { token: verifyToken }); // spent
    await post('/auth/password/forgot', { email: owner.email });
    const resetToken = await api.linkToken(owner.email, '/redefinir-senha');
    await post('/auth/password/reset', { token: resetToken, password: newPassword });
    await post('/auth/password/reset', { token: resetToken, password: newPassword }); // spent

    const output = lines.join('\n');
    // Proves the capture works: requests and errors were recorded.
    expect(output).toContain('/api/v1/auth/sign-up');
    expect(output).toContain('/api/v1/auth/password/reset');
    for (const secret of [
      PASSWORD,
      newPassword,
      'short7!',
      'wrong-secret-789',
      verifyToken,
      resetToken,
      owner.token,
      owner.refresh,
      signedIn.body.accessToken,
      signedIn.refresh!,
      '?token=',
      '$argon2',
      '$scrypt',
    ]) {
      expect(output).not.toContain(secret);
    }
  });
});
