import { TrainingSessionStatus } from '@config/database/schema';
import type { SessionWriter } from '@shared/repository/trainingSessions.repository';
import {
  sessionClosed,
  sessionNotFound,
  setNotFound,
} from '@shared/training/sessionErrors';

export interface SetAddress {
  sessionId: string;
  exerciseId: string;
  setNumber: number;
}

/**
 * The exercise of a set that can still be changed. Holds the session, so no
 * set enters it after it is completed.
 */
export async function openSet(
  writer: SessionWriter,
  studentId: string,
  { sessionId, exerciseId, setNumber }: SetAddress,
) {
  const session = await writer.lockSession(studentId, sessionId);
  if (!session) throw sessionNotFound();
  if (session.status !== TrainingSessionStatus.IN_PROGRESS) {
    throw sessionClosed();
  }
  const exercises = await writer.exercisesOf(sessionId);
  const exercise = exercises.find((item) => item.id === exerciseId);
  if (!exercise || setNumber < 1 || setNumber > exercise.sets) {
    throw setNotFound();
  }
  return exercise;
}
