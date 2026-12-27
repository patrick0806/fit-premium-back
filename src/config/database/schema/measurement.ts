import { sql } from 'drizzle-orm';
import {
  check,
  date,
  index,
  numeric,
  pgEnum,
  pgTable,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import { organizations } from './organization';
import { students } from './student';

export enum MeasurementAuthor {
  COACH = 'COACH',
  STUDENT = 'STUDENT',
}

export const measurementAuthorEnum = pgEnum('measurement_author', [
  MeasurementAuthor.COACH,
  MeasurementAuthor.STUDENT,
]);

const owned = () => ({
  id: uuid('id')
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  organizationId: uuid('organization_id')
    .notNull()
    .references(() => organizations.id, { onDelete: 'cascade' }),
  studentId: uuid('student_id')
    .notNull()
    .references(() => students.id, { onDelete: 'cascade' }),
});

const measure = (name: string) =>
  numeric(name, { precision: 4, scale: 1, mode: 'number' });

/** Health data: never logged, and erased when the consent is withdrawn. */
export const studentMeasurements = pgTable(
  'student_measurements',
  {
    ...owned(),
    day: date('day', { mode: 'string' }).notNull(),
    weightKg: measure('weight_kg'),
    heightCm: measure('height_cm'),
    waistCm: measure('waist_cm'),
    hipCm: measure('hip_cm'),
    chestCm: measure('chest_cm'),
    /** Right side, so that values compare. */
    armCm: measure('arm_cm'),
    thighCm: measure('thigh_cm'),
    author: measurementAuthorEnum('author').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    index('student_measurements_student_idx').on(t.studentId, t.day),
    index('student_measurements_organization_idx').on(t.organizationId),
    check(
      'student_measurements_any',
      sql`num_nonnulls(${t.weightKg}, ${t.heightCm}, ${t.waistCm}, ${t.hipCm},
        ${t.chestCm}, ${t.armCm}, ${t.thighCm}) > 0`,
    ),
  ],
);

/** Which text was accepted. The anamnesis one covers the measures too. */
export enum HealthConsentScope {
  MEASURES = 'MEASURES',
  ANAMNESIS = 'ANAMNESIS',
}

export const healthConsentScopeEnum = pgEnum('health_consent_scope', [
  HealthConsentScope.MEASURES,
  HealthConsentScope.ANAMNESIS,
]);

/**
 * The consent of the student for health data. A withdrawn one is kept as
 * evidence; only one of each scope may be in force.
 */
export const studentHealthConsents = pgTable(
  'student_health_consents',
  {
    ...owned(),
    scope: healthConsentScopeEnum('scope')
      .notNull()
      .default(HealthConsentScope.MEASURES),
    version: varchar('version', { length: 32 }).notNull(),
    acceptedAt: timestamp('accepted_at', { withTimezone: true }).notNull(),
    withdrawnAt: timestamp('withdrawn_at', { withTimezone: true }),
  },
  (t) => [
    uniqueIndex('student_health_consents_open_idx')
      .on(t.studentId, t.scope)
      .where(sql`${t.withdrawnAt} IS NULL`),
  ],
);

export type Measurement = typeof studentMeasurements.$inferSelect;
