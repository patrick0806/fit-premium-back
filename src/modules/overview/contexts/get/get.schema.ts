import { z } from 'zod';
import { TrainingSessionStatus } from '@config/database/schema';

const frequency = z.object({
  completed: z.number(),
  expected: z.number(),
  percent: z.number().nullable(),
});

export const overviewResponse = z.object({
  today: z.string(),
  week: z.object({
    days: z.array(
      z.object({
        day: z.string(),
        completed: z.number(),
        previous: z.number(),
      }),
    ),
    total: z.number(),
    previousTotal: z.number(),
  }),
  /** Of the students who were expected to train in the current month. */
  month: frequency,
  students: z.array(
    z.object({
      studentId: z.uuid(),
      planName: z.string().nullable(),
      frequency: frequency.nullable(),
    }),
  ),
  /** Active students with a plan, 7 days or more without a completed one. */
  inactive: z.array(
    z.object({
      studentId: z.uuid(),
      name: z.string(),
      phoneNumber: z.string().nullable(),
      days: z.number().int(),
      lastCompletedDay: z.string().nullable(),
    }),
  ),
  recentSessions: z.array(
    z.object({
      sessionId: z.uuid(),
      studentId: z.uuid(),
      studentName: z.string(),
      planName: z.string(),
      workoutName: z.string().nullable(),
      workoutPosition: z.number(),
      day: z.string(),
      status: z.enum(TrainingSessionStatus),
      hasFeedback: z.boolean(),
    }),
  ),
});

export type OverviewResponse = z.infer<typeof overviewResponse>;
