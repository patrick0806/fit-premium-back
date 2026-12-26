import { Injectable } from '@nestjs/common';
import { LegalAcceptanceService } from '@shared/legal/legalAcceptance.service';
import type { AuthUser } from '@shared/interfaces/authUser.interface';
import type { MeResponseDto } from './me.schema';

@Injectable()
export class MeService {
  constructor(private readonly legal: LegalAcceptanceService) {}

  /**
   * Identity only, so it can answer before the email is verified. Fields are
   * listed one by one: a new column is not exposed by accident.
   */
  async execute(user: AuthUser): Promise<MeResponseDto> {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      emailVerified: user.emailVerified,
      phoneNumber: user.phoneNumber,
      cref: user.cref,
      pendingDocuments: await this.legal.pending({ userId: user.id }),
    };
  }
}
