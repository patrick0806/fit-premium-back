import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  AuthenticationRegistry,
  PasswordResetHandler,
  type PasswordResetLink,
} from '@nestjs/authentication';
import { Mailer, type Mailable } from '@nestjs/mail';
import { UserRole } from '@config/database/schema';
import { UsersRepository } from '@shared/repository';

@Injectable()
export class PasswordResetMail
  implements Mailable<PasswordResetLink & { supportEmail: string }>
{
  render({ url, supportEmail }: PasswordResetLink & { supportEmail: string }) {
    return {
      subject: 'Redefina sua senha do Premium Fit',
      template: 'password-reset',
      context: { url, supportEmail },
    };
  }
}

@Injectable()
export class PasswordResetMailer extends PasswordResetHandler {
  constructor(
    private readonly usersRepository: UsersRepository,
    private readonly mailer: Mailer,
    registry: AuthenticationRegistry,
    private readonly config: ConfigService,
  ) {
    super();
    registry.registerHandler('passwordReset', this);
  }

  async findUser(email: string) {
    const found = await this.usersRepository.findCredentials(email);
    // An administrator is reset by the operator only: no link is sent.
    if (found?.user.role === UserRole.ADMIN) {
      return null;
    }
    return (
      found && {
        id: found.user.id,
        email: found.user.email,
        passwordHash: found.passwordHash,
      }
    );
  }

  async send(link: PasswordResetLink) {
    const user = await this.usersRepository.findById(link.userId);
    if (!user) {
      return;
    }
    const supportEmail = this.config.get<string>('SUPPORT_EMAIL') ?? '';
    await this.mailer.send(PasswordResetMail, {
      to: link.email,
      data: { ...link, supportEmail },
    });
  }

  updatePassword(userId: string, passwordHash: string) {
    return this.usersRepository.updatePasswordHash(userId, passwordHash);
  }
}
