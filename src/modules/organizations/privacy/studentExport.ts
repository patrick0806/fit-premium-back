import { asc, eq } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import {
  legalAcceptances,
  studentHealthConsents,
  studentMeasurements,
  students,
  studentAnamneses,
  studentSuspensions,
  studentTrainingFrequencies,
  trainingPlans,
  trainingSessions,
} from '@config/database/schema';
import { exportPlans, exportSessions } from './trainingExport';

/** Everything of one student, in one organization; `null` when unknown. */
export async function exportStudent(db: NodePgDatabase, id: string) {
  const [student] = await db
    .select({
      name: students.name,
      email: students.email,
      phoneNumber: students.phoneNumber,
      status: students.status,
      createdAt: students.createdAt,
      activatedAt: students.activatedAt,
      // Written by the personal: whoever answers decides about delivering it.
      internalNoteOfTheCoach: students.notes,
    })
    .from(students)
    .where(eq(students.id, id));
  if (!student) return null;

  return {
    ...student,
    legalAcceptances: await db
      .select({
        document: legalAcceptances.document,
        version: legalAcceptances.version,
        acceptedAt: legalAcceptances.acceptedAt,
      })
      .from(legalAcceptances)
      .where(eq(legalAcceptances.studentId, id))
      .orderBy(asc(legalAcceptances.acceptedAt)),
    plans: await exportPlans(db, eq(trainingPlans.studentId, id)),
    sessions: await exportSessions(db, eq(trainingSessions.studentId, id)),
    plannedWeeklyFrequency: await db
      .select({
        weeklyFrequency: studentTrainingFrequencies.weeklyFrequency,
        effectiveFrom: studentTrainingFrequencies.effectiveFrom,
      })
      .from(studentTrainingFrequencies)
      .where(eq(studentTrainingFrequencies.studentId, id))
      .orderBy(asc(studentTrainingFrequencies.effectiveFrom)),
    suspensions: await db
      .select({
        startedAt: studentSuspensions.startedAt,
        endedAt: studentSuspensions.endedAt,
      })
      .from(studentSuspensions)
      .where(eq(studentSuspensions.studentId, id))
      .orderBy(asc(studentSuspensions.startedAt)),
    anamneses: await db
      .select({
        version: studentAnamneses.version,
        requestedAt: studentAnamneses.requestedAt,
        answeredAt: studentAnamneses.answeredAt,
        answers: studentAnamneses.answers,
      })
      .from(studentAnamneses)
      .where(eq(studentAnamneses.studentId, id))
      .orderBy(asc(studentAnamneses.requestedAt)),
    healthConsents: await db
      .select({
        scope: studentHealthConsents.scope,
        version: studentHealthConsents.version,
        acceptedAt: studentHealthConsents.acceptedAt,
        withdrawnAt: studentHealthConsents.withdrawnAt,
      })
      .from(studentHealthConsents)
      .where(eq(studentHealthConsents.studentId, id))
      .orderBy(asc(studentHealthConsents.acceptedAt)),
    measurements: await db
      .select({
        day: studentMeasurements.day,
        weightKg: studentMeasurements.weightKg,
        heightCm: studentMeasurements.heightCm,
        waistCm: studentMeasurements.waistCm,
        hipCm: studentMeasurements.hipCm,
        chestCm: studentMeasurements.chestCm,
        armCm: studentMeasurements.armCm,
        thighCm: studentMeasurements.thighCm,
        recordedBy: studentMeasurements.author,
      })
      .from(studentMeasurements)
      .where(eq(studentMeasurements.studentId, id))
      .orderBy(asc(studentMeasurements.day)),
  };
}

export type StudentExport = NonNullable<
  Awaited<ReturnType<typeof exportStudent>>
>;
