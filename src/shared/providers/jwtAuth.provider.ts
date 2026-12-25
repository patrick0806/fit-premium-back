import { Injectable } from '@nestjs/common';
import {
  AuthenticationRegistry,
  JwtBearerProvider,
  type JwtClaims,
} from '@nestjs/authentication';
import type { AuthUser } from '@shared/interfaces/authUser.interface';
import { UsersRepository } from '@shared/repository';
import { studentIdOf } from '@shared/students/subject';

/**
 * Bearer access tokens. The user is loaded on every request, so a deactivated
 * account is refused even with a token that has not expired, and the password
 * hash never leaves this provider.
 */
@Injectable()
export class JwtAuthProvider extends JwtBearerProvider<AuthUser> {
  constructor(
    private readonly usersRepository: UsersRepository,
    registry: AuthenticationRegistry,
  ) {
    super();
    registry.registerProvider(this);
  }

  protected async validate(claims: JwtClaims): Promise<AuthUser | null> {
    // A student subject is not an account id.
    if (!claims.sub || studentIdOf(claims.sub) !== null) {
      return null;
    }
    const user = await this.usersRepository.findById(claims.sub);
    if (!user || !user.isActive) {
      return null;
    }
    const { password: _password, ...safeUser } = user;
    return safeUser;
  }
}
