import { PasswordHasher } from '@nestjs/authentication';
import { Injectable, UnauthorizedException } from '@nestjs/common';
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

    if (!user || !valid || !user.isActive) {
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
