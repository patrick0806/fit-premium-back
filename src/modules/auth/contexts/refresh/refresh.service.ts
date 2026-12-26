import { Injectable } from '@nestjs/common';
import { RefreshTokenError, TokenService } from '@nestjs/authentication';
import { UserRole } from '@config/database/schema';
import { UsersRepository } from '@shared/repository';
import { studentIdOf } from '@shared/students/subject';
import { subjectOf } from '@shared/utils/subjectOf.util';

@Injectable()
export class RefreshService {
  constructor(
    private readonly tokenService: TokenService,
    private readonly usersRepository: UsersRepository,
  ) {}

  /** Rotates the refresh token. An inactive or removed account ends its session. */
  async execute(refreshToken: string) {
    const pair = await this.tokenService.refresh(refreshToken);
    const subject = subjectOf(pair.accessToken);
    const user =
      studentIdOf(subject) === null
        ? await this.usersRepository.findById(subject)
        : null;
    if (!user?.isActive || user.role !== UserRole.USER) {
      await this.tokenService.revoke(pair.refreshToken);
      throw new RefreshTokenError('invalid');
    }
    return pair;
  }
}


