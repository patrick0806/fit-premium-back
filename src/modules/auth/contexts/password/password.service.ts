import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PasswordHasher } from '@nestjs/authentication';
import { UsersRepository } from '@shared/repository';
import {
  passwordIncorrect,
  passwordUnchanged,
} from '@shared/validation/accountErrors';
import type { ChangePasswordDto } from '@shared/validation/password.schema';

@Injectable()
export class ChangePasswordService {
  constructor(
    private readonly usersRepository: UsersRepository,
    private readonly passwordHasher: PasswordHasher,
  ) {}

  /** Ends every session: the caller starts a new one for who asked. */
  async execute(
    userId: string,
    { currentPassword, newPassword }: ChangePasswordDto,
  ): Promise<void> {
    const user = await this.usersRepository.findById(userId);
    if (!user) {
      throw new UnauthorizedException();
    }
    if (!(await this.passwordHasher.verify(currentPassword, user.password))) {
      throw passwordIncorrect();
    }
    if (newPassword === currentPassword) {
      throw passwordUnchanged();
    }
    await this.usersRepository.changePassword(
      userId,
      await this.passwordHasher.hash(newPassword),
    );
  }
}
