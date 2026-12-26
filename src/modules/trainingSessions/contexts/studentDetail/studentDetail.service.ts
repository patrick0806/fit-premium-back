import { Injectable } from '@nestjs/common';
import { MediaSigner } from '@shared/exercises/mediaSigner';
import {
  StudentsRepository,
  TrainingSessionsRepository,
} from '@shared/repository';
import { studentNotFound } from '@shared/subscriptions/errors';
import { sessionNotFound } from '@shared/training/sessionErrors';
import { toSessionDetail } from '../sessionView';

@Injectable()
export class StudentSessionDetailService {
  constructor(
    private readonly students: StudentsRepository,
    private readonly sessions: TrainingSessionsRepository,
    private readonly signer: MediaSigner,
  ) {}

  async execute(organizationId: string, studentId: string, sessionId: string) {
    if (!(await this.students.findById(organizationId, studentId))) {
      throw studentNotFound();
    }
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
