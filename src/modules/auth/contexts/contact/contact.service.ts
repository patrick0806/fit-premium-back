import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import {
  EmailVerificationService,
  PasswordHasher,
} from '@nestjs/authentication';
import { UsersRepository } from '@shared/repository';
import { passwordIncorrect } from '@shared/subscriptions/errors';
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
  ) {}

  /**
   * The ways an owner signs in, changed with the current password, also before
   * the email is verified. A new email has to be verified again.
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
    const saved = await this.usersRepository.updateContact(
      userId,
      { email: change.email, phoneNumber: change.phoneNumber },
      emailChanged,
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
    if (!emailChanged) {
      return { user };
    }
    try {
      await this.emailVerificationService.send(user);
      return { user, verificationEmailSent: true };
    } catch {
      // The change is made: the person can ask for the link again.
      this.logger.warn('Verification email could not be sent after a change');
      return { user, verificationEmailSent: false };
    }
  }
}
