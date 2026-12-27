import { Injectable } from '@nestjs/common';
import { TrainingSessionStatus } from '@config/database/schema';
import { TrainingSessionsRepository } from '@shared/repository';
import type { StudentPrincipal } from '@shared/students/studentAuth.provider';
import { feedbackOpen } from '@shared/training/feedback';
import {
  feedbackClosed,
  sessionNotCompleted,
  sessionNotFound,
} from '@shared/training/sessionErrors';
import type { FeedbackDto } from './feedback.schema';

/** Apart from completing: a failure here never loses the workout. */
@Injectable()
export class SessionFeedbackService {
  constructor(private readonly sessions: TrainingSessionsRepository) {}

  async execute(
    { organizationId, id }: StudentPrincipal,
    sessionId: string,
    { effort, comment }: FeedbackDto,
  ) {
    await this.sessions.transaction(organizationId, async (writer) => {
      const session = await writer.lockSession(id, sessionId);
      if (!session) throw sessionNotFound();
      if (session.status !== TrainingSessionStatus.COMPLETED) {
        throw sessionNotCompleted();
      }
      if (!feedbackOpen(session, new Date())) throw feedbackClosed();
      await writer.saveFeedback(sessionId, { effort, feedback: comment });
    });
  }
}
