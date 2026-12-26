import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  AuthenticationRegistry,
  EmailVerificationHandler,
  type EmailVerificationLink,
} from '@nestjs/authentication';
import { Mailer, type Mailable } from '@nestjs/mail';
import { isResettingPassword } from '@shared/providers/passwordResetScope';
import { UsersRepository } from '@shared/repository';

@Injectable()
export class VerifyEmailMail
  implements Mailable<EmailVerificationLink & { supportEmail: string }>
{
  render({ url, supportEmail }: EmailVerificationLink & { supportEmail: string }) {
    return {
      subject: 'Confirme seu e-mail no Premium Fit',
      template: 'verify-email',
      context: { url, supportEmail },
    };
  }
}

@Injectable()
export class EmailVerificationMailer extends EmailVerificationHandler {
  constructor(
    private readonly usersRepository: UsersRepository,
    private readonly mailer: Mailer,
    registry: AuthenticationRegistry,
    private readonly config: ConfigService,
  ) {
    super();
    registry.registerHandler('emailVerification', this);
  }

  async send(link: EmailVerificationLink) {
    const supportEmail = this.config.get<string>('SUPPORT_EMAIL') ?? '';
    await this.mailer.send(VerifyEmailMail, {
      to: link.email,
      data: { ...link, supportEmail },
    });
  }

  // Runs when the link is used. It verifies nothing if the address changed since.
  markVerified(userId: string, email: string) {
    if (isResettingPassword()) {
      return Promise.resolve(false);
    }
    return this.usersRepository.markEmailVerified(userId, email);
  }
}
