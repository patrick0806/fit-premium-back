import { Injectable } from '@nestjs/common';
import { RefreshTokenError, TokenService } from '@nestjs/authentication';
import { UserRole } from '@config/database/schema';
import {
  ADMIN_SIGNED_IN_AT,
  isAdminSessionOver,
} from '@shared/platformAdmin/session';
import { UsersRepository } from '@shared/repository';
import { studentIdOf } from '@shared/students/subject';
import { claimsOf } from '@shared/utils/claimsOf.util';

@Injectable()
export class AdminRefreshService {
  constructor(
    private readonly tokenService: TokenService,
    private readonly usersRepository: UsersRepository,
  ) {}

  /** Rotates the token of an active administrator, up to 12 hours. */
  async execute(refreshToken: string, now: Date = new Date()) {
    const pair = await this.tokenService.refresh(refreshToken);
    const claims = claimsOf(pair.accessToken);
    const subject = String(claims.sub);
    const user =
      studentIdOf(subject) === null
        ? await this.usersRepository.findById(subject)
        : null;
    if (
      !user?.isActive ||
      user.role !== UserRole.ADMIN ||
      isAdminSessionOver(claims[ADMIN_SIGNED_IN_AT], now.getTime())
    ) {
      await this.tokenService.revoke(pair.refreshToken);
      throw new RefreshTokenError('invalid');
    }
    return pair;
  }
}
