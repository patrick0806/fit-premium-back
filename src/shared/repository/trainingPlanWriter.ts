import { and, desc, eq, inArray, isNull, or, sql } from 'drizzle-orm';
import {
  exerciseMedia,
  exercises,
  MediaStatus,
  students,
  studentTrainingFrequencies,
  trainingPlans,
  type Exercise,
} from '@config/database/schema';
import { seatAnamnesisStudent } from './anamnesisSeat';
import {
  loadTree,
  ofOrganization,
  writeContent,
  type PlanRows,
  type PlanTree,
  type Transaction,
} from './trainingPlanRows';

/** What can be read and written while a change to plans is in progress. */
export interface PlanWriter {
  /** `share` to copy it, `update` to change it. */
  lockTemplate(
    templateId: string,
    mode: 'share' | 'update',
  ): Promise<PlanTree | null>;
  /**
   * A plan gives a student of the anamnesis a seat; `false` when there is none.
   * Call before `lockStudent`.
   */
  seatForPlan(studentId: string): Promise<boolean>;
  /** Serializes the changes to the plan of one student. */
  lockStudent(studentId: string): Promise<boolean>;
  /** Call `lockStudent` first. */
  findStudentPlan(studentId: string): Promise<PlanTree | null>;
  /** The ones visible to the organization, held until the end. */
  libraryExercises(ids: string[]): Promise<Exercise[]>;
  /** Global ones, by their key in the versioned catalog. */
  catalogExercises(keys: string[]): Promise<Exercise[]>;
  /** `false` when one of the files cannot be used. Keeps them from removal. */
  holdMedia(ids: string[]): Promise<boolean>;
  insert(studentId: string | null, rows: PlanRows): Promise<string>;
  /** Replaces the content of a plan returned by one of the locks above. */
  save(planId: string, rows: PlanRows): Promise<void>;
  remove(planId: string): Promise<void>;
  currentFrequency(studentId: string): Promise<number | null>;
  recordFrequency(studentId: string, value: number | null): Promise<void>;
}

export function planWriter(
  tx: Transaction,
  organizationId: string,
): PlanWriter {
  const own = (planId: string) =>
    and(ofOrganization(organizationId), eq(trainingPlans.id, planId));

  return {
    async lockTemplate(templateId, mode) {
      const [plan] = await tx
        .select()
        .from(trainingPlans)
        .where(and(own(templateId), isNull(trainingPlans.studentId)))
        .for(mode);
      return plan ? loadTree(tx, plan) : null;
    },

    seatForPlan: (studentId) =>
      seatAnamnesisStudent(tx, organizationId, studentId),

    async lockStudent(studentId) {
      const [student] = await tx
        .select({ id: students.id })
        .from(students)
        .where(
          and(
            eq(students.organizationId, organizationId),
            eq(students.id, studentId),
          ),
        )
        .for('no key update');
      return Boolean(student);
    },

    async findStudentPlan(studentId) {
      const [plan] = await tx
        .select()
        .from(trainingPlans)
        .where(
          and(
            ofOrganization(organizationId),
            eq(trainingPlans.studentId, studentId),
          ),
        )
        .for('update');
      return plan ? loadTree(tx, plan) : null;
    },

    catalogExercises(keys) {
      return tx
        .select()
        .from(exercises)
        .where(
          and(
            isNull(exercises.organizationId),
            inArray(exercises.catalogKey, keys),
          ),
        );
    },

    libraryExercises(ids) {
      if (!ids.length) return Promise.resolve([]);
      return tx
        .select()
        .from(exercises)
        .where(
          and(
            inArray(exercises.id, ids),
            or(
              isNull(exercises.organizationId),
              eq(exercises.organizationId, organizationId),
            ),
          ),
        )
        .for('share');
    },

    async holdMedia(ids) {
      const wanted = [...new Set(ids)];
      if (!wanted.length) return true;
      const found = await tx
        .select({ id: exerciseMedia.id })
        .from(exerciseMedia)
        .where(
          and(
            inArray(exerciseMedia.id, wanted),
            eq(exerciseMedia.status, MediaStatus.READY),
            or(
              isNull(exerciseMedia.organizationId),
              eq(exerciseMedia.organizationId, organizationId),
            ),
          ),
        )
        .for('share');
      return found.length === wanted.length;
    },

    async insert(studentId, rows) {
      const [{ id }] = await tx
        .insert(trainingPlans)
        .values({ organizationId, studentId, name: rows.name })
        .returning({ id: trainingPlans.id });
      await writeContent(tx, id, rows.workouts);
      return id;
    },

    async save(planId, rows) {
      const [saved] = await tx
        .update(trainingPlans)
        .set({
          name: rows.name,
          revision: sql`gen_random_uuid()`,
          updatedAt: new Date(),
        })
        .where(own(planId))
        .returning({ id: trainingPlans.id });
      if (saved) await writeContent(tx, planId, rows.workouts);
    },

    async remove(planId) {
      await tx.delete(trainingPlans).where(own(planId));
    },

    async currentFrequency(studentId) {
      const [row] = await tx
        .select({ value: studentTrainingFrequencies.weeklyFrequency })
        .from(studentTrainingFrequencies)
        .where(
          and(
            eq(studentTrainingFrequencies.organizationId, organizationId),
            eq(studentTrainingFrequencies.studentId, studentId),
          ),
        )
        .orderBy(desc(studentTrainingFrequencies.effectiveFrom))
        .limit(1);
      return row?.value ?? null;
    },

    async recordFrequency(studentId, value) {
      // The time of the write, not of the start of the transaction: a waiting
      // one would otherwise be recorded before the one it waited for.
      await tx.insert(studentTrainingFrequencies).values({
        organizationId,
        studentId,
        weeklyFrequency: value,
        effectiveFrom: new Date(),
      });
    },
  };
}
