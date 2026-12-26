import { Injectable } from '@nestjs/common';
import {
  AuthenticationError,
  MfaService,
  PasswordHasher,
  TokenService,
} from '@nestjs/authentication';
import { UserRole, type AuditAction } from '@config/database/schema';
import {
  enrollmentExpired,
  invalidCredentials,
} from '@shared/platformAdmin/errors';
import { ADMIN_SIGNED_IN_AT } from '@shared/platformAdmin/session';
import { PlatformAuditRepository, UsersRepository } from '@shared/repository';
import type { AdminSignInDto } from './signIn.schema';

export type AdminSignIn =
  /** No authenticator yet: access to set one up, and nothing else. */
  | { setupRequired: true; accessToken: string; expiresIn: number }
  | {
      setupRequired: false;
      accessToken: string;
      expiresIn: number;
      refreshToken: string;
    };

@Injectable()
export class AdminSignInService {
  constructor(
    private readonly usersRepository: UsersRepository,
    private readonly passwordHasher: PasswordHasher,
    private readonly mfa: MfaService,
    private readonly tokenService: TokenService,
    private readonly audit: PlatformAuditRepository,
  ) {}

  async execute(
    { email, password, code, recoveryCode }: AdminSignInDto,
    now: Date = new Date(),
  ): Promise<AdminSignIn> {
    const user = await this.usersRepository.findByEmail(email);
    const valid = await this.passwordHasher.verify(password, user?.password);
    if (user?.role !== UserRole.ADMIN) {
      throw invalidCredentials();
    }
    if (!valid || !user.isActive) {
      await this.record(user.id, 'admin.sign_in_refused');
      throw invalidCredentials();
    }

    if (!(await this.mfa.isEnrolled(user.id))) {
      const expires = user.mfaEnrollmentExpiresAt;
      if (!expires || expires <= now) {
        throw enrollmentExpired();
      }
      const { accessToken, refreshToken, expiresIn } =
        await this.tokenService.issue(user.id, { method: 'password' });
      // Without a session to renew: it lasts as long as this access.
      await this.tokenService.revoke(refreshToken);
      return { setupRequired: true, accessToken, expiresIn };
    }

    const tokens = await this.tokenService
      .issue(user.id, {
        method: 'password',
        claims: { [ADMIN_SIGNED_IN_AT]: now.getTime() },
        secondFactor: { code, recoveryCode },
      })
      .catch(async (error: unknown) => {
        // A missing code is a step of the sign-in, not a refusal.
        if (error instanceof AuthenticationError && (code || recoveryCode)) {
          await this.record(user.id, 'admin.sign_in_refused');
        }
        throw error;
      });
    if (recoveryCode) {
      await this.record(user.id, 'admin.recovery_code_used');
    }
    await this.record(user.id, 'admin.sign_in');
    return { setupRequired: false, ...tokens };
  }

  private record(userId: string, action: AuditAction) {
    return this.audit.record({
      actorUserId: userId,
      actorOrigin: 'admin',
      action,
    });
  }
}
