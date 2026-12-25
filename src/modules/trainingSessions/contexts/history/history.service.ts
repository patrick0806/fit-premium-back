import { Injectable } from '@nestjs/common';
import { TrainingSessionsRepository } from '@shared/repository';
import type { StudentPrincipal } from '@shared/students/studentAuth.provider';
import { toSessionPage, type HistoryQuery } from '../sessionView';

@Injectable()
export class SessionHistoryService {
  constructor(private readonly sessions: TrainingSessionsRepository) {}

  async execute(
    { organizationId, id }: StudentPrincipal,
    query: HistoryQuery,
  ) {
    return toSessionPage(
      query,
      await this.sessions.list(organizationId, id, query),
    );
  }
}
