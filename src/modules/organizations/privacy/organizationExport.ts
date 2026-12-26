import { and, asc, eq, isNull } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import {
  brandImages,
  brands,
  coachPages,
  exerciseMedia,
  exercises,
  legalAcceptances,
  organizations,
  students,
  subscriptions,
  trainingPlans,
  users,
} from '@config/database/schema';
import { exportStudent, type StudentExport } from './studentExport';
import { exportPlans } from './trainingExport';

/** The account, the organization and what it keeps, students included. */
export async function exportOrganization(db: NodePgDatabase, id: string) {
  const [organization] = await db
    .select({
      name: organizations.name,
      cnpj: organizations.cnpj,
      studentAccessCode: organizations.studentAccessCode,
      createdAt: organizations.createdAt,
    })
    .from(organizations)
    .where(eq(organizations.id, id));
  if (!organization) return null;

  const members = await db
    .select({ id: students.id })
    .from(students)
    .where(eq(students.organizationId, id))
    .orderBy(asc(students.createdAt));
  const studentData: StudentExport[] = [];
  for (const member of members) {
    const data = await exportStudent(db, member.id);
    if (data) studentData.push(data);
  }

  return {
    organization,
    owner: await db
      .select({
        name: users.name,
        email: users.email,
        emailVerified: users.emailVerified,
        phoneNumber: users.phoneNumber,
        cref: users.cref,
        createdAt: users.createdAt,
      })
      .from(users)
      .where(eq(users.organizationId, id)),
    legalAcceptances: await db
      .select({
        document: legalAcceptances.document,
        version: legalAcceptances.version,
        acceptedAt: legalAcceptances.acceptedAt,
      })
      .from(legalAcceptances)
      .innerJoin(users, eq(legalAcceptances.userId, users.id))
      .where(eq(users.organizationId, id)),
    subscription: await db
      .select({
        plan: subscriptions.plan,
        customStudentLimit: subscriptions.customStudentLimit,
        customPriceCents: subscriptions.customPriceCents,
        status: subscriptions.status,
        trialEndsAt: subscriptions.trialEndsAt,
      })
      .from(subscriptions)
      .where(eq(subscriptions.organizationId, id)),
    brand: await db
      .select({
        name: brands.name,
        logoImageId: brands.logoImageId,
        primaryColor: brands.primaryColor,
        secondaryColor: brands.secondaryColor,
      })
      .from(brands)
      .where(eq(brands.organizationId, id)),
    page: await db
      .select({
        slug: coachPages.slug,
        template: coachPages.template,
        content: coachPages.content,
        publishedAt: coachPages.publishedAt,
      })
      .from(coachPages)
      .where(eq(coachPages.organizationId, id)),
    images: await db
      .select({
        id: brandImages.id,
        width: brandImages.width,
        height: brandImages.height,
        createdAt: brandImages.createdAt,
      })
      .from(brandImages)
      .where(eq(brandImages.organizationId, id)),
    files: await db
      .select({
        id: exerciseMedia.id,
        kind: exerciseMedia.kind,
        contentType: exerciseMedia.contentType,
        size: exerciseMedia.size,
        createdAt: exerciseMedia.createdAt,
      })
      .from(exerciseMedia)
      .where(eq(exerciseMedia.organizationId, id)),
    exercises: await db
      .select({
        name: exercises.name,
        muscleGroup: exercises.muscleGroup,
        category: exercises.category,
        instructions: exercises.instructions,
        videoUrl: exercises.videoUrl,
        mediaId: exercises.mediaId,
        createdAt: exercises.createdAt,
      })
      .from(exercises)
      .where(eq(exercises.organizationId, id)),
    trainingTemplates: await exportPlans(
      db,
      and(
        eq(trainingPlans.organizationId, id),
        isNull(trainingPlans.studentId),
      )!,
    ),
    students: studentData,
  };
}
