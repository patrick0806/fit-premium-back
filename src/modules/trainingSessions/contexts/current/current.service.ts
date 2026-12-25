import { Injectable } from '@nestjs/common';
import { TrainingSessionsRepository } from '@shared/repository';
import type { StudentPrincipal } from '@shared/students/studentAuth.provider';
import { toSessionDetail } from '../sessionView';

@Injectable()
export class CurrentSessionService {
  constructor(private readonly sessions: TrainingSessionsRepository) {}

  async execute({ organizationId, id }: StudentPrincipal) {
    const session = await this.sessions.findCurrent(organizationId, id);
    return { session: session ? toSessionDetail(session) : null };
  }
}
