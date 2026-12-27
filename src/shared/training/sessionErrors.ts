import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';

/** The same answer for a session of another student and for none. */
export const sessionNotFound = () =>
  new NotFoundException('Session not found', {
    errorCode: 'session_not_found',
  });

export const workoutNotFound = () =>
  new NotFoundException('Workout not found', {
    errorCode: 'workout_not_found',
  });

export const setNotFound = () =>
  new NotFoundException('Set not found', { errorCode: 'set_not_found' });

export const sessionMediaNotFound = () =>
  new NotFoundException('Media not found', { errorCode: 'media_not_found' });

export const sessionInProgress = () =>
  new ConflictException('Another session is in progress', {
    errorCode: 'session_in_progress',
  });

export const sessionClosed = () =>
  new ConflictException('The session is over', {
    errorCode: 'session_closed',
  });

export const lastSetPending = () =>
  new ConflictException('The last set of the workout is not done', {
    errorCode: 'last_set_pending',
  });

export const sessionNotCompleted = () =>
  new ConflictException('The session was not completed', {
    errorCode: 'session_not_completed',
  });

export const feedbackClosed = () =>
  new ConflictException('The time to answer about this session is over', {
    errorCode: 'feedback_closed',
  });

export const repsNotUsed = () =>
  new BadRequestException('This exercise has no repetitions', {
    errorCode: 'reps_not_used',
  });

/** A month still to come, or before the student activated the access. */
export const monthOutOfRange = () =>
  new BadRequestException('There is no frequency for this month', {
    errorCode: 'month_out_of_range',
  });
