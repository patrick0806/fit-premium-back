import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, asc, count, countDistinct, eq, isNull } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import {
  students,
  trainingExercises,
  trainingPlans,
  trainingWorkouts,
} from '@config/database/schema';
import { containsText, foldedColumn } from './textSearch';
import {
  loadTree,
  ofOrganization,
  type ExerciseRow,
  type PlanTree,
  type Transaction,
} from './trainingPlanRows';
import { planWriter, type PlanWriter } from './trainingPlanWriter';

export type { ExerciseRow, PlanRows, PlanTree, WorkoutRow } from './trainingPlanRows';
export type { PlanWriter } from './trainingPlanWriter';

export interface TemplateListQuery {
  search?: string;
  page: number;
  pageSize: number;
}

export interface StudentPlan {
  plan: PlanTree | null;
  weeklyFrequency: number | null;
}

/** Every query is restricted to the organization received. */
@Injectable()
export class TrainingPlansRepository {
  constructor(@InjectDrizzle() private readonly db: NodePgDatabase) {}

  /** All or nothing: an error thrown by `work` writes nothing. */
  transaction<T>(
    organizationId: string,
    work: (writer: PlanWriter) => Promise<T>,
  ): Promise<T> {
    return this.db.transaction((tx) => work(planWriter(tx, organizationId)));
  }

  async listTemplates(organizationId: string, query: TemplateListQuery) {
    const where = and(
      ofOrganization(organizationId),
      isNull(trainingPlans.studentId),
      query.search
        ? containsText(trainingPlans.name, query.search)
        : undefined,
    );
    const [rows, [{ total }]] = await Promise.all([
      this.db
        .select({
          id: trainingPlans.id,
          name: trainingPlans.name,
          updatedAt: trainingPlans.updatedAt,
          workoutCount: countDistinct(trainingWorkouts.id),
          exerciseCount: count(trainingExercises.id),
        })
        .from(trainingPlans)
        .leftJoin(
          trainingWorkouts,
          eq(trainingWorkouts.planId, trainingPlans.id),
        )
        .leftJoin(
          trainingExercises,
          eq(trainingExercises.workoutId, trainingWorkouts.id),
        )
        .where(where)
        .groupBy(trainingPlans.id)
        .orderBy(
          asc(foldedColumn(trainingPlans.name)),
          asc(trainingPlans.id),
        )
        .limit(query.pageSize)
        .offset((query.page - 1) * query.pageSize),
      this.db.select({ total: count() }).from(trainingPlans).where(where),
    ]);
    return { rows, total };
  }

  findTemplate(
    organizationId: string,
    templateId: string,
  ): Promise<PlanTree | null> {
    return this.read(async (tx) => {
      const [plan] = await tx
        .select()
        .from(trainingPlans)
        .where(
          and(
            ofOrganization(organizationId),
            eq(trainingPlans.id, templateId),
            isNull(trainingPlans.studentId),
          ),
        );
      return plan ? loadTree(tx, plan) : null;
    });
  }

  async deleteTemplate(
    organizationId: string,
    templateId: string,
  ): Promise<boolean> {
    const removed = await this.db
      .delete(trainingPlans)
      .where(
        and(
          ofOrganization(organizationId),
          eq(trainingPlans.id, templateId),
          isNull(trainingPlans.studentId),
        ),
      )
      .returning({ id: trainingPlans.id });
    return removed.length > 0;
  }

  /** `null` when the organization has no such student. */
  findStudentPlan(
    organizationId: string,
    studentId: string,
  ): Promise<StudentPlan | null> {
    return this.read(async (tx) => {
      const writer = planWriter(tx, organizationId);
      const [student] = await tx
        .select({ id: students.id })
        .from(students)
        .where(
          and(
            eq(students.organizationId, organizationId),
            eq(students.id, studentId),
          ),
        );
      if (!student) return null;
      const [plan] = await tx
        .select()
        .from(trainingPlans)
        .where(
          and(
            ofOrganization(organizationId),
            eq(trainingPlans.studentId, studentId),
          ),
        );
      return {
        plan: plan ? await loadTree(tx, plan) : null,
        weeklyFrequency: plan
          ? await writer.currentFrequency(studentId)
          : null,
      };
    });
  }

  /** One exercise of the plan of this student, or `null`. */
  async findStudentItem(
    organizationId: string,
    studentId: string,
    itemId: string,
  ): Promise<Pick<ExerciseRow, 'mediaId'> | null> {
    const [row] = await this.db
      .select({ mediaId: trainingExercises.mediaId })
      .from(trainingExercises)
      .innerJoin(
        trainingWorkouts,
        eq(trainingWorkouts.id, trainingExercises.workoutId),
      )
      .innerJoin(trainingPlans, eq(trainingPlans.id, trainingWorkouts.planId))
      .where(
        and(
          ofOrganization(organizationId),
          eq(trainingPlans.studentId, studentId),
          eq(trainingExercises.id, itemId),
        ),
      );
    return row ?? null;
  }

  /** One snapshot, so a save in progress is never seen halfway. */
  private read<T>(work: (tx: Transaction) => Promise<T>): Promise<T> {
    return this.db.transaction(work, {
      isolationLevel: 'repeatable read',
      accessMode: 'read only',
    });
  }
}
