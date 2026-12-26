import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import {
  EmailVerificationService,
  PasswordHasher,
} from '@nestjs/authentication';
import { ContactChangedMailer } from '@shared/mail/contactChanged.mailer';
import { UsersRepository } from '@shared/repository';
import { passwordIncorrect } from '@shared/validation/accountErrors';
import { emailTaken, phoneTaken } from '@shared/validation/accountErrors';

export interface ContactChange {
  email: string;
  phoneNumber: string | null;
  currentPassword: string;
}

@Injectable()
export class UpdateContactService {
  private readonly logger = new Logger(UpdateContactService.name);

  constructor(
    private readonly usersRepository: UsersRepository,
    private readonly passwordHasher: PasswordHasher,
    private readonly emailVerificationService: EmailVerificationService,
    private readonly contactChangedMailer: ContactChangedMailer,
  ) {}

  /**
   * The ways an owner signs in, changed with the current password, also before
   * the email is verified. A new email has to be verified again. A change ends
   * every session: the caller starts a new one for who made it.
   */
  async execute(userId: string, change: ContactChange) {
    const current = await this.usersRepository.findById(userId);
    if (!current) {
      throw new UnauthorizedException();
    }
    const valid = await this.passwordHasher.verify(
      change.currentPassword,
      current.password,
    );
    if (!valid) {
      throw passwordIncorrect();
    }
    const emailChanged = change.email !== current.email;
    const phoneChanged = change.phoneNumber !== current.phoneNumber;
    const changed = emailChanged || phoneChanged;
    const saved = await this.usersRepository.updateContact(
      userId,
      { email: change.email, phoneNumber: change.phoneNumber },
      { emailChanged, endSessions: changed },
    );
    if (saved === 'email') {
      throw emailTaken();
    }
    if (saved === 'phone') {
      throw phoneTaken();
    }
    if (!saved) {
      throw new UnauthorizedException();
    }
    const { password: _password, ...user } = saved;
    // Only a verified address is known to be of the owner of the account.
    if (changed && current.emailVerified) {
      await this.warn(current.email, { emailChanged, phoneChanged });
    }
    if (!emailChanged) {
      return { user, changed };
    }
    try {
      await this.emailVerificationService.send(user);
      return { user, changed, verificationEmailSent: true };
    } catch {
      // The change is made: the person can ask for the link again.
      this.logger.warn('Verification email could not be sent after a change');
      return { user, changed, verificationEmailSent: false };
    }
  }

  private async warn(
    previousEmail: string,
    changes: { emailChanged: boolean; phoneChanged: boolean },
  ) {
    try {
      await this.contactChangedMailer.send(previousEmail, changes);
    } catch {
      this.logger.warn('The notice of a contact change could not be sent');
    }
  }
}
