import { Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import { MailEvents, type MailFailedEvent } from '@nestjs/mail';
import { filter } from 'rxjs';

/** A code of a provider or of the network, never free text. */
const CODE = /^[A-Za-z0-9_]{1,40}$/;

const codeOf = (value: unknown) =>
  typeof value === 'string' && CODE.test(value) ? value : undefined;

/**
 * Why a mail failed. The message of the error, the recipients and the subject
 * are never read: they carry addresses, names and links.
 */
export function describeMailFailure(event: MailFailedEvent) {
  const error = event.error as {
    constructor?: { name?: string };
    code?: unknown;
    providerCode?: unknown;
    cause?: { code?: unknown };
  } | null;
  const status = typeof error?.code === 'number' ? error.code : undefined;
  const providerCode = codeOf(error?.providerCode);
  const causeCode = codeOf(error?.cause?.code);
  return {
    category: 'mail.send.failed',
    mail: event.mail,
    transport: event.transport,
    attempts: event.attempts,
    permanent: event.permanent,
    type: error?.constructor?.name ?? typeof event.error,
    ...(status !== undefined && { status }),
    ...(providerCode && { providerCode }),
    ...(causeCode && { causeCode }),
  };
}

/** One place for every send, the ones of the authentication library included. */
@Injectable()
export class MailFailureLogger implements OnModuleInit {
  private readonly logger = new Logger(MailFailureLogger.name);

  constructor(private readonly events: MailEvents) {}

  onModuleInit() {
    this.events.events$
      .pipe(filter((event): event is MailFailedEvent => event.type === 'failed'))
      .subscribe((event) => this.logger.error(describeMailFailure(event)));
  }
}
