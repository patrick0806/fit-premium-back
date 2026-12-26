import { PasswordHasher } from '@nestjs/authentication';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { UserRole } from '@config/database/schema';
import { UsersRepository } from '@shared/repository';
import { isEmailLogin } from '@shared/validation/login.schema';

@Injectable()
export class SignInService {
  constructor(
    private readonly usersRepository: UsersRepository,
    private readonly passwordHasher: PasswordHasher,
  ) {}

  /** `login` normalized: an email, or the digits of a phone. */
  async execute(login: string, password: string) {
    const user = isEmailLogin(login)
      ? await this.usersRepository.findByEmail(login)
      : await this.usersRepository.findByPhone(login);

    const valid = await this.passwordHasher.verify(password, user?.password);

    // An administrator has its own sign-in, and is unknown to this one.
    if (!user || !valid || !user.isActive || user.role !== UserRole.USER) {
      throw new UnauthorizedException('Invalid credentials');
    }

    if (this.passwordHasher.needsRehash(user.password)) {
      await this.usersRepository.updatePasswordHash(
        user.id,
        await this.passwordHasher.hash(password),
      );
    }
    return user;
  }
}
