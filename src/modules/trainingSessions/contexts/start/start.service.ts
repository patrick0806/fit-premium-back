import { Injectable } from '@nestjs/common';
import { MediaSigner } from '@shared/exercises/mediaSigner';
import { TrainingSessionStatus } from '@config/database/schema';
import { TrainingSessionsRepository } from '@shared/repository';
import type { StudentPrincipal } from '@shared/students/studentAuth.provider';
import { studentNotFound } from '@shared/subscriptions/errors';
import { sessionDay } from '@shared/training/sessionDay';
import {
  sessionInProgress,
  sessionNotFound,
  workoutNotFound,
} from '@shared/training/sessionErrors';
import { toSessionDetail } from '../sessionView';
import type { StartSessionDto } from './start.schema';

@Injectable()
export class StartSessionService {
  constructor(
    private readonly sessions: TrainingSessionsRepository,
    private readonly signer: MediaSigner,
  ) {}

  async execute(
    { organizationId, id: studentId }: StudentPrincipal,
    { workoutId, abandonSessionId }: StartSessionDto,
  ) {
    const sessionId = await this.sessions.transaction(
      organizationId,
      async (writer) => {
        if (!(await writer.lockStudent(studentId))) throw studentNotFound();
        const open = await writer.lockOpen(studentId);
        if (open) {
          // Only the session the student saw can be left behind.
          if (
            open.status === TrainingSessionStatus.IN_PROGRESS &&
            open.id !== abandonSessionId
          ) {
            throw sessionInProgress();
          }
          await writer.close(open.id, TrainingSessionStatus.INCOMPLETE);
        }
        const plan = await writer.findPlan(studentId);
        const position =
          plan?.workouts.findIndex((workout) => workout.id === workoutId) ?? -1;
        // Thrown inside the transaction: the close above is undone.
        if (!plan || position < 0) throw workoutNotFound();
        const workout = plan.workouts[position];
        const startedAt = new Date();
        return writer.insert({
          studentId,
          day: sessionDay(startedAt),
          startedAt,
          planId: plan.id,
          planName: plan.name,
          workoutId,
          workoutName: workout.name,
          workoutPosition: position,
          exercises: workout.exercises,
        });
      },
    );
    const session = await this.sessions.findById(
      organizationId,
      studentId,
      sessionId,
    );
    if (!session) throw sessionNotFound();
    return toSessionDetail(
      session,
      await this.signer.previews(session.media),
    );
  }
}
