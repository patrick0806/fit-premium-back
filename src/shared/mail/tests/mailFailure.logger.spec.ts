import { Logger } from '@nestjs/common';
import {
  MailConnectionError,
  MailProviderError,
  MailTimeoutError,
  type MailEvents,
  type MailFailedEvent,
} from '@nestjs/mail';
import { Subject } from 'rxjs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MailFailureLogger } from '../mailFailure.logger';

const SECRETS = ['joao@example.com', 'Studio Ana', 'https://app.test', 'tok123'];

const failed = (error: unknown): MailFailedEvent => ({
  type: 'failed',
  messageId: '<1@example.com>',
  mail: 'StudentInviteMail',
  recipients: ['joao@example.com'],
  subject: 'Seu convite de Studio Ana',
  transport: 'ResendTransport',
  attempts: 1,
  durationMs: 10,
  permanent: true,
  error,
});

function record(error: unknown) {
  const events$ = new Subject<unknown>();
  const spy = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
  new MailFailureLogger({ events$ } as unknown as MailEvents).onModuleInit();
  events$.next({ ...failed(error), type: 'sent' });
  events$.next(failed(error));
  expect(spy).toHaveBeenCalledOnce();
  const written = spy.mock.calls[0][0] as Record<string, unknown>;
  for (const secret of SECRETS) {
    expect(JSON.stringify(written)).not.toContain(secret);
  }
  return written;
}

afterEach(() => vi.restoreAllMocks());

describe('MailFailureLogger', () => {
  it('records status and code of a refusal, not its text', () => {
    const error = new MailProviderError({
      provider: 'resend',
      status: 403,
      providerCode: 'validation_error',
      detail: 'You can only send to joao@example.com https://app.test/tok123',
    });

    expect(record(error)).toEqual({
      category: 'mail.send.failed',
      mail: 'StudentInviteMail',
      transport: 'ResendTransport',
      attempts: 1,
      permanent: true,
      type: 'MailProviderError',
      status: 403,
      providerCode: 'validation_error',
    });
  });

  it('records the network code of a failed connection', () => {
    const error = new MailConnectionError('joao@example.com unreachable', {
      permanent: false,
      cause: Object.assign(new Error('Studio Ana'), { code: 'ECONNREFUSED' }),
    });

    expect(record(error)).toMatchObject({
      type: 'MailConnectionError',
      causeCode: 'ECONNREFUSED',
    });
  });

  it('records a timeout, and something that is not an error', () => {
    expect(record(new MailTimeoutError('request', 1000, 'tok123'))).toMatchObject(
      { type: 'MailTimeoutError' },
    );
    vi.restoreAllMocks();
    expect(record(undefined)).toMatchObject({ type: 'undefined' });
  });
});
