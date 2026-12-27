import { beforeEach, describe, expect, it } from 'vitest';
import { TrainingSessionStatus } from '@config/database/schema';
import { fakeSessions, read, student } from '../../tests/fakeSessions';
import { SessionFeedbackService } from '../feedback.service';

const completed = (completedAt = new Date()) =>
  read({ status: TrainingSessionStatus.COMPLETED, completedAt });
const answer = { effort: 4, comment: 'Pesado' };

describe('SessionFeedbackService', () => {
  let fake: ReturnType<typeof fakeSessions>;
  let service: SessionFeedbackService;
  beforeEach(() => {
    fake = fakeSessions();
    fake.writer.lockSession.mockResolvedValue(completed());
    service = new SessionFeedbackService(fake.repository);
  });

  it('saves at the end of the workout', async () => {
    await service.execute(student, 'session', answer);

    expect(fake.writer.lockSession).toHaveBeenCalledWith('student', 'session');
    expect(fake.writer.saveFeedback).toHaveBeenCalledWith('session', {
      effort: 4,
      feedback: 'Pesado',
    });
  });

  it.each([
    ['a session not of the student', null, 'session_not_found'],
    ['an open session', read(), 'session_not_completed'],
    ['an incomplete one', read({ day: '2020-01-01' }), 'session_not_completed'],
    [
      'one completed over an hour ago',
      completed(new Date(Date.now() - 61 * 60 * 1000)),
      'feedback_closed',
    ],
  ])('refuses %s', async (_name, session, errorCode) => {
    fake.writer.lockSession.mockResolvedValue(session);

    await expect(
      service.execute(student, 'session', answer),
    ).rejects.toMatchObject({ response: { errorCode } });
    expect(fake.writer.saveFeedback).not.toHaveBeenCalled();
  });
});
