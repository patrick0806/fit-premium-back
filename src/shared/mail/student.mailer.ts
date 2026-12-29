import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Mailer, type Mailable } from '@nestjs/mail';
import { BrandLogo } from './brandLogo';
import { changedContact, type ContactChanges } from './changedContact';

export interface StudentBrand {
  brandName: string;
  /** Storage key of the logo, when the personal has one. */
  logoKey?: string | null;
}

export interface StudentMailData extends StudentBrand {
  url: string;
}

@Injectable()
export class StudentInviteMail implements Mailable<StudentMailData> {
  render(data: StudentMailData) {
    return {
      subject: `Seu convite de ${data.brandName}`,
      template: 'student-invite',
      context: { ...data },
    };
  }
}

@Injectable()
export class StudentPasswordResetMail implements Mailable<StudentMailData> {
  render(data: StudentMailData) {
    return {
      subject: `Redefina sua senha em ${data.brandName}`,
      template: 'student-password-reset',
      context: { ...data },
    };
  }
}

@Injectable()
export class StudentContactChangedMail implements Mailable<{
  brandName: string;
  what: string;
}> {
  render(data: { brandName: string; what: string }) {
    return {
      subject: `Seus dados de acesso em ${data.brandName} mudaram`,
      template: 'student-contact-changed',
      context: { ...data },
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
    private readonly brandLogo: BrandLogo,
  ) {}

  async sendInvite(to: string, data: StudentMailData): Promise<void> {
    await this.mailer.send(StudentInviteMail, await this.options(to, data));
  }

  async sendPasswordReset(to: string, data: StudentMailData): Promise<void> {
    await this.mailer.send(
      StudentPasswordResetMail,
      await this.options(to, data),
    );
  }

  async sendContactChanged(
    to: string,
    brand: StudentBrand,
    changes: ContactChanges,
  ): Promise<void> {
    const data = { ...brand, what: changedContact(changes) };
    await this.mailer.send(
      StudentContactChangedMail,
      await this.options(to, data),
    );
  }

  private async options<T extends StudentBrand>(
    to: string,
    { logoKey, ...rest }: T,
  ) {
    const address = addressOf(this.config.getOrThrow<string>('MAIL_FROM'));
    const logo = await this.brandLogo.load(logoKey);
    return {
      to,
      data: { ...rest, ...logo?.context },
      from: { name: rest.brandName, address },
      ...(logo && { attachments: logo.attachments }),
    };
  }
}
