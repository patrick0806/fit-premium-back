import { Injectable } from '@nestjs/common';
import type { AuthUser } from '@shared/interfaces/authUser.interface';
import type { MeResponseDto } from './me.schema';

@Injectable()
export class MeService {
  /**
   * Identity only, so it can answer before the email is verified. Fields are
   * listed one by one: a new column is not exposed by accident.
   */
  execute(user: AuthUser): MeResponseDto {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      emailVerified: user.emailVerified,
      phoneNumber: user.phoneNumber,
      cref: user.cref,
    };
  }
}
