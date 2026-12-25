import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Mailer, type Mailable } from '@nestjs/mail';

export interface StudentMailData {
  brandName: string;
  url: string;
}

@Injectable()
export class StudentInviteMail implements Mailable<StudentMailData> {
  render({ brandName, url }: StudentMailData) {
    return {
      subject: `Seu convite de ${brandName}`,
      template: 'student-invite',
      context: { brandName, url },
    };
  }
}

@Injectable()
export class StudentPasswordResetMail implements Mailable<StudentMailData> {
  render({ brandName, url }: StudentMailData) {
    return {
      subject: `Redefina sua senha em ${brandName}`,
      template: 'student-password-reset',
      context: { brandName, url },
    };
  }
}

/** `Name <a@b.c>` or `a@b.c`. */
const addressOf = (from: string) => /<([^>]+)>/.exec(from)?.[1] ?? from.trim();

/**
 * Mail to students: the sender is shown as the brand of the personal, from the
 * same address as every other message.
 */
@Injectable()
export class StudentMailer {
  constructor(
    private readonly mailer: Mailer,
    private readonly config: ConfigService,
  ) {}

  async sendInvite(to: string, data: StudentMailData): Promise<void> {
    await this.mailer.send(StudentInviteMail, this.options(to, data));
  }

  async sendPasswordReset(to: string, data: StudentMailData): Promise<void> {
    await this.mailer.send(StudentPasswordResetMail, this.options(to, data));
  }

  private options(to: string, data: StudentMailData) {
    const address = addressOf(this.config.getOrThrow<string>('MAIL_FROM'));
    return { to, data, from: { name: data.brandName, address } };
  }
}
