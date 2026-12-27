import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Mailer, type Mailable } from '@nestjs/mail';
import { describeFailure } from '@shared/filters/failure';

interface OwnerData {
  supportEmail: string;
  date?: string;
  settingsUrl?: string;
  studentName?: string;
}

const ownerMail = (subject: string, template: string) => {
  @Injectable()
  class OwnerMail implements Mailable<OwnerData> {
    render(data: OwnerData) {
      return { subject, template, context: { ...data } };
    }
  }
  return OwnerMail;
};

export const DeletionScheduledMail = ownerMail(
  'A exclusão da sua conta está agendada',
  'deletion-scheduled',
);
export const DeletionCanceledMail = ownerMail(
  'A exclusão da sua conta foi cancelada',
  'deletion-canceled',
);
export const DeletionDoneMail = ownerMail(
  'Sua conta foi excluída',
  'deletion-done',
);
export const StudentLeftMail = ownerMail(
  'Um aluno excluiu a própria conta',
  'student-left',
);

@Injectable()
export class StudentAccountDeletedMail
  implements Mailable<{ brandName: string }>
{
  render({ brandName }: { brandName: string }) {
    return {
      subject: `Sua conta em ${brandName} foi excluída`,
      template: 'student-account-deleted',
      context: { brandName },
    };
  }
}

/** `Name <a@b.c>` or `a@b.c`. */
const addressOf = (from: string) => /<([^>]+)>/.exec(from)?.[1] ?? from.trim();

/** The calendar day in Brazil, such as `3 de janeiro de 2027`. */
const day = (date: Date) =>
  new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'long',
    timeZone: 'America/Sao_Paulo',
  }).format(date);

/**
 * Notices of the deletions asked through the product. They follow something
 * already done, so a failure is recorded and never undoes it.
 */
@Injectable()
export class DataDeletionMailer {
  private readonly logger = new Logger(DataDeletionMailer.name);

  constructor(
    private readonly mailer: Mailer,
    private readonly config: ConfigService,
  ) {}

  scheduled(emails: string[], at: Date) {
    const settingsUrl = `${this.config.getOrThrow<string>('APP_URL')}/painel/configuracoes`;
    return this.owners(DeletionScheduledMail, emails, {
      date: day(at),
      settingsUrl,
    });
  }

  canceled(emails: string[]) {
    return this.owners(DeletionCanceledMail, emails);
  }

  done(emails: string[]) {
    return this.owners(DeletionDoneMail, emails);
  }

  studentLeft(emails: string[], studentName: string) {
    return this.owners(StudentLeftMail, emails, { studentName });
  }

  async studentDeleted(to: string, brandName: string): Promise<void> {
    const address = addressOf(this.config.getOrThrow<string>('MAIL_FROM'));
    await this.attempt(() =>
      this.mailer.send(StudentAccountDeletedMail, {
        to,
        data: { brandName },
        from: { name: brandName, address },
      }),
    );
  }

  private async owners(
    mail: typeof DeletionDoneMail,
    emails: string[],
    data: Omit<OwnerData, 'supportEmail'> = {},
  ) {
    const supportEmail = this.config.get<string>('SUPPORT_EMAIL') ?? '';
    for (const to of emails) {
      await this.attempt(() =>
        this.mailer.send(mail, { to, data: { ...data, supportEmail } }),
      );
    }
  }

  private async attempt(send: () => Promise<unknown>) {
    try {
      await send();
    } catch (error) {
      this.logger.warn({
        category: 'data_deletion.notice_failed',
        failure: describeFailure(error),
      });
    }
  }
}
