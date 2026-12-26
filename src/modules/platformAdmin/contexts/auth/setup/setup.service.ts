import { Injectable } from '@nestjs/common';
import {
  MfaAlreadyEnrolledError,
  MfaService,
  PasswordHasher,
  TokenService,
} from '@nestjs/authentication';
import {
  alreadyEnrolled,
  codeInvalid,
  enrollmentExpired,
  passwordReused,
} from '@shared/platformAdmin/errors';
import { PlatformAuditRepository, UsersRepository } from '@shared/repository';
import type { AuthUser } from '@shared/interfaces/authUser.interface';
import type { ConfirmAuthenticatorDto } from './setup.schema';

/** First access: an authenticator and a password of the administrator's own. */
@Injectable()
export class AdminSetupService {
  constructor(
    private readonly usersRepository: UsersRepository,
    private readonly passwordHasher: PasswordHasher,
    private readonly mfa: MfaService,
    private readonly tokenService: TokenService,
    private readonly audit: PlatformAuditRepository,
  ) {}

  /** The secret to add to the authenticator. Repeating it replaces it. */
  async enroll(admin: AuthUser, now: Date = new Date()) {
    this.assertInTime(admin, now);
    try {
      const { secret, uri } = await this.mfa.enroll(admin.id, admin.email);
      return { secret, uri };
    } catch (error) {
      if (error instanceof MfaAlreadyEnrolledError) {
        throw alreadyEnrolled();
      }
      throw error;
    }
  }

  /**
   * Activates the authenticator and replaces the temporary password, which the
   * operator has seen. The recovery codes are answered only here.
   */
  async confirm(
    admin: AuthUser,
    { code, password }: ConfirmAuthenticatorDto,
    now: Date = new Date(),
  ) {
    this.assertInTime(admin, now);
    if (await this.mfa.isEnrolled(admin.id)) {
      throw alreadyEnrolled();
    }
    const current = await this.usersRepository.findById(admin.id);
    if (await this.passwordHasher.verify(password, current?.password)) {
      throw passwordReused();
    }
    if (!(await this.mfa.confirm(admin.id, code))) {
      throw codeInvalid();
    }
    await this.usersRepository.completeAdminSetup(
      admin.id,
      await this.passwordHasher.hash(password),
    );
    await this.tokenService.revokeAll(admin.id);
    const recoveryCodes = await this.mfa.generateRecoveryCodes(admin.id);
    await this.audit.record({
      actorUserId: admin.id,
      actorOrigin: 'admin',
      action: 'admin.mfa_enrolled',
    });
    return { recoveryCodes };
  }

  private assertInTime({ mfaEnrollmentExpiresAt }: AuthUser, now: Date) {
    if (!mfaEnrollmentExpiresAt || mfaEnrollmentExpiresAt <= now) {
      throw enrollmentExpired();
    }
  }
}
