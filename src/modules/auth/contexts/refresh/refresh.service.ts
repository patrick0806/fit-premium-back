import { Injectable } from '@nestjs/common';
import { RefreshTokenError, TokenService } from '@nestjs/authentication';
import { UsersRepository } from '@shared/repository';

@Injectable()
export class RefreshService {
  constructor(
    private readonly tokenService: TokenService,
    private readonly usersRepository: UsersRepository,
  ) {}

  /** Rotates the refresh token. An inactive or removed account ends its session. */
  async execute(refreshToken: string) {
    const pair = await this.tokenService.refresh(refreshToken);
    const user = await this.usersRepository.findById(subjectOf(pair.accessToken));
    if (!user?.isActive) {
      await this.tokenService.revoke(pair.refreshToken);
      throw new RefreshTokenError('invalid');
    }
    return pair;
  }
}

/** `sub` of an access token this API has just signed, so it needs no verification. */
function subjectOf(accessToken: string): string {
  const payload = Buffer.from(accessToken.split('.')[1], 'base64url').toString();
  return (JSON.parse(payload) as { sub: string }).sub;
}
