import type { Plan } from '../../../src/config/database/schema';
import { ChangePlanService } from '../../../src/modules/subscriptions/contexts/changePlan/changePlan.service';
import { ActivateStudentService } from '../../../src/modules/students/contexts/activate/activate.service';
import { ReactivateStudentService } from '../../../src/modules/students/contexts/reactivate/reactivate.service';
import { RegisterStudentService } from '../../../src/modules/students/contexts/register/register.service';
import { SuspendStudentService } from '../../../src/modules/students/contexts/suspend/suspend.service';
import { StudentLinkPurpose } from '../../../src/config/database/schema';
import { StudentLinksRepository } from '../../../src/shared/repository';
import { LEGAL_VERSIONS } from '../../../src/shared/constants/legal';
import { PASSWORD, type TestApp } from './app';

/** Activates through a fresh invite, as the public route does. */
function activator(api: TestApp) {
  const service = api.app.get(ActivateStudentService, { strict: false });
  const links = api.app.get(StudentLinksRepository, { strict: false });
  return async (organizationId: string, studentId: string) => {
    const [row] = await api.query<{ email: string; code: string }>(
      `SELECT s.email, o.student_access_code AS code
         FROM students s, organizations o
        WHERE s.id = $1 AND o.id = $2`,
      [studentId, organizationId],
    );
    const now = new Date();
    const token = await links.issue({
      studentId,
      purpose: StudentLinkPurpose.INVITE_EMAIL,
      email: row.email,
      createdAt: now,
      expiresAt: new Date(now.getTime() + 60_000),
    });
    return service.execute({
      accessCode: row.code,
      token: token!,
      password: PASSWORD,
      termsVersion: LEGAL_VERSIONS.TERMS,
      privacyVersion: LEGAL_VERSIONS.PRIVACY_POLICY,
    });
  };
}

/** The seat operations, called as the application resolves them. */
export function studentOperations(api: TestApp) {
  const get = <T>(service: new (...args: never[]) => T) =>
    api.app.get(service, { strict: false });
  return {
    register: get(RegisterStudentService),
    activate: { execute: activator(api) },
    suspend: get(SuspendStudentService),
    reactivate: get(ReactivateStudentService),
    changePlan: {
      /** As an administrator would, once the trial is over. */
      execute: (organizationId: string, plan: 'BASIC' | 'STANDARD') =>
        get(ChangePlanService).execute(
          organizationId,
          { plan: plan as Plan, reason: 'integration test' },
          '00000000-0000-4000-8000-000000000000',
          new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
        ),
    },
  };
}

/** An owner signed up through the API, with the id of the organization. */
export async function createTenant(
  api: TestApp,
  extra: { email?: string } = {},
) {
  const owner = await api.createOwner(extra);
  const [{ organization_id }] = await api.query<{ organization_id: string }>(
    'SELECT organization_id FROM users WHERE email = $1',
    [owner.email],
  );
  return { ...owner, organizationId: organization_id };
}

/** Writes students directly, as a manual correction would. Returns their ids. */
export async function seedStudents(
  api: TestApp,
  organizationId: string,
  status: 'PENDING' | 'ACTIVE' | 'SUSPENDED',
  total: number,
): Promise<string[]> {
  const rows = await api.query<{ id: string }>(
    `INSERT INTO students (organization_id, name, email, status)
     SELECT $1, 'Aluno', gen_random_uuid() || '@example.com', $2::student_status
       FROM generate_series(1, $3) RETURNING id`,
    [organizationId, status, total],
  );
  return rows.map((row) => row.id);
}

export async function countByStatus(api: TestApp, organizationId: string) {
  const rows = await api.query<{ status: string; total: number }>(
    'SELECT status, count(*)::int AS total FROM students WHERE organization_id = $1 GROUP BY status',
    [organizationId],
  );
  return Object.fromEntries(rows.map((row) => [row.status, row.total]));
}
