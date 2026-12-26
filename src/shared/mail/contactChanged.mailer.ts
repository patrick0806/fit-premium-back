import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Mailer, type Mailable } from '@nestjs/mail';
import { changedContact, type ContactChanges } from './changedContact';

interface ContactChangedData {
  what: string;
  supportEmail: string;
}

@Injectable()
export class ContactChangedMail implements Mailable<ContactChangedData> {
  render(data: ContactChangedData) {
    return {
      subject: 'Os dados de acesso da sua conta mudaram',
      template: 'contact-changed',
      context: { ...data },
    };
  }
}

/** Tells the previous address of an owner, without saying the new value. */
@Injectable()
export class ContactChangedMailer {
  constructor(
    private readonly mailer: Mailer,
    private readonly config: ConfigService,
  ) {}

  async send(to: string, changes: ContactChanges): Promise<void> {
    await this.mailer.send(ContactChangedMail, {
      to,
      data: {
        what: changedContact(changes),
        supportEmail: this.config.get<string>('SUPPORT_EMAIL') ?? '',
      },
    });
  }
}
