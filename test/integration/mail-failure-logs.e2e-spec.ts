import { MailProviderError } from '@nestjs/mail';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createTestApp, type TestApp } from './support/app';
import { captureLogs } from './support/logs';
import { createCoach } from './support/studentFlow';

let api: TestApp;
const { lines, start: captureOutput } = captureLogs();
beforeAll(async () => {
  api = await createTestApp();
  captureOutput();
});
afterAll(async () => {
  vi.restoreAllMocks();
  await api.close();
});

describe('logs of a mail that failed', () => {
  it('carry the reason and nothing about who it was for', async () => {
    await api.reset();
    const coach = await createCoach(api);
    lines.length = 0;
    const send = vi.spyOn(api.mailbox, 'send').mockRejectedValueOnce(
      new MailProviderError({
        provider: 'resend',
        status: 403,
        providerCode: 'validation_error',
        detail: 'You can only send to recusado@aluno.test',
      }),
    );
    try {
      const created = await api.request('POST', '/organization/students', {
        token: coach.token,
        body: { name: 'Nome Recusado', email: 'recusado@aluno.test' },
      });

      expect(created.status).toBe(201);
      expect(created.body.inviteSent).toBe(false);
      const output = lines.join('\n');
      expect(output).toContain('mail.send.failed');
      expect(output).toContain('validation_error');
      expect(output).toContain('403');
      for (const secret of ['recusado', 'Nome Recusado', 'token=']) {
        expect(output).not.toContain(secret);
      }
    } finally {
      send.mockRestore();
    }
  });
});
