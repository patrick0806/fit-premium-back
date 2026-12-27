import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestApp, type TestApp } from './support/app';
import {
  countByStatus,
  createTenant,
  seedStudents,
  studentOperations,
} from './support/students';

let api: TestApp;
let students: ReturnType<typeof studentOperations>;
let org: string;
let token: string;

beforeAll(async () => {
  api = await createTestApp();
  students = studentOperations(api);
});
beforeEach(async () => {
  await api.reset();
  ({ organizationId: org, token } = await createTenant(api));
});
afterAll(() => api.close());

const subscription = async () =>
  (await api.request('GET', '/organization/subscription', { token })).body;
const usage = async () => (await subscription()).students;
const newStudent = (email: string) => ({ name: 'João', email });
const limitReached = { status: 409, errorCode: 'student_limit_reached' };
/** What the student is told at activation: nothing about seats. */
const unavailable = { status: 403, errorCode: 'access_unavailable' };

describe('plan and seats', () => {
  it('starts on the free plan, with one seat', async () => {
    await api.reset();
    const owner = await api.createOwner({}, true, { plan: 'FREE' });
    token = owner.token;

    expect(await subscription()).toEqual({
      plan: 'FREE',
      status: 'FREE',
      blocked: false,
      students: { active: 0, limit: 1, available: 1 },
      priceCents: 0,
      plans: [
        { plan: 'FREE', studentLimit: 1, priceCents: 0 },
        { plan: 'BASIC', studentLimit: 10, priceCents: 3990 },
        { plan: 'STANDARD', studentLimit: 30, priceCents: 7990 },
      ],
    });
  });

  it('counts only active students', async () => {
    await seedStudents(api, org, 'ACTIVE', 4);
    await seedStudents(api, org, 'PENDING', 3);
    await seedStudents(api, org, 'SUSPENDED', 2);

    expect(await usage()).toEqual({ active: 4, limit: 10, available: 6 });
  });

  it('holds the basic limit on registration and activation', async () => {
    await seedStudents(api, org, 'ACTIVE', 9);
    const first = await students.register.execute(
      org,
      newStudent('a@example.com'),
    );
    const second = await students.register.execute(
      org,
      newStudent('b@example.com'),
    );
    expect(await usage()).toMatchObject({ active: 9 });

    await students.activate.execute(org, first.id);
    await expect(
      students.activate.execute(org, second.id),
    ).rejects.toMatchObject(unavailable);
    await expect(
      students.register.execute(org, newStudent('c@example.com')),
    ).rejects.toMatchObject(limitReached);
    expect(await countByStatus(api, org)).toEqual({ ACTIVE: 10, PENDING: 1 });
  });

  it('holds 30 seats on the standard plan', async () => {
    await students.changePlan.execute(org, 'STANDARD' as never);
    await seedStudents(api, org, 'ACTIVE', 29);
    const [last, extra] = await seedStudents(api, org, 'PENDING', 2);

    await students.activate.execute(org, last);
    await expect(students.activate.execute(org, extra)).rejects.toMatchObject(
      unavailable,
    );
    expect(await usage()).toEqual({ active: 30, limit: 30, available: 0 });
  });

  it('follows the catalog on the next operation', async () => {
    await seedStudents(api, org, 'ACTIVE', 10);
    await api.query(`UPDATE plans SET student_limit = 15 WHERE code = 'BASIC'`);

    await students.register.execute(org, newStudent('a@example.com'));

    expect(await usage()).toEqual({ active: 10, limit: 15, available: 5 });
  });

  it('holds the negotiated limit of a Business', async () => {
    await api.query(
      `UPDATE subscriptions SET plan = 'BUSINESS', custom_student_limit = 2`,
    );
    const pending = await seedStudents(api, org, 'PENDING', 3);

    const activations = await Promise.allSettled(
      pending.map((id) => students.activate.execute(org, id)),
    );

    expect(
      activations.filter((r) => r.status === 'fulfilled'),
    ).toHaveLength(2);
    expect(await subscription()).toMatchObject({
      plan: 'BUSINESS',
      students: { active: 2, limit: 2, available: 0 },
      priceCents: null,
    });
  });

  it('frees the seat on suspension', async () => {
    const [first] = await seedStudents(api, org, 'ACTIVE', 10);

    await students.suspend.execute(org, first);
    await students.suspend.execute(org, first);

    expect(await usage()).toMatchObject({ active: 9, available: 1 });
    await students.register.execute(org, newStudent('a@example.com'));
    await students.reactivate.execute(org, first);
    expect(await usage()).toMatchObject({ active: 10 });
  });

  it('keeps everyone above the limit and refuses new entries until there is room', async () => {
    const active = await seedStudents(api, org, 'ACTIVE', 12);
    const [pending] = await seedStudents(api, org, 'PENDING', 1);
    expect(await usage()).toEqual({ active: 12, limit: 10, available: 0 });

    await students.suspend.execute(org, active[0]);
    await students.suspend.execute(org, active[1]);
    await expect(students.activate.execute(org, pending)).rejects.toMatchObject(
      unavailable,
    );
    await expect(
      students.reactivate.execute(org, active[0]),
    ).rejects.toMatchObject(limitReached);
    await expect(
      students.register.execute(org, newStudent('a@example.com')),
    ).rejects.toMatchObject(limitReached);

    await students.suspend.execute(org, active[2]);
    await students.activate.execute(org, pending);
    expect(await usage()).toMatchObject({ active: 10 });
  });
});

describe('simultaneous operations', () => {
  const winners = (results: PromiseSettledResult<unknown>[]) =>
    results.filter((r) => r.status === 'fulfilled').length;

  it('gives the last seat to exactly one, over repeated rounds', async () => {
    for (let round = 0; round < 10; round++) {
      await api.query('DELETE FROM students');
      await seedStudents(api, org, 'ACTIVE', 9);
      const pending = await seedStudents(api, org, 'PENDING', 4);
      const suspended = await seedStudents(api, org, 'SUSPENDED', 4);

      const results = await Promise.allSettled([
        ...pending.map((id) => students.activate.execute(org, id)),
        ...suspended.map((id) => students.reactivate.execute(org, id)),
      ]);

      expect(winners(results)).toBe(1);
      for (const result of results) {
        if (result.status === 'rejected')
          expect([
            limitReached.errorCode,
            unavailable.errorCode,
          ]).toContain((result.reason as { errorCode: string }).errorCode);
      }
      expect(await usage()).toMatchObject({ active: 10 });
    }
  });

  it('does not let one organization take the seat of another', async () => {
    const other = await createTenant(api, { email: 'bia@example.com' });
    await seedStudents(api, org, 'ACTIVE', 9);
    await seedStudents(api, other.organizationId, 'ACTIVE', 9);
    const [mine] = await seedStudents(api, org, 'PENDING', 1);
    const [theirs] = await seedStudents(
      api,
      other.organizationId,
      'PENDING',
      1,
    );

    const results = await Promise.allSettled([
      students.activate.execute(org, mine),
      students.activate.execute(other.organizationId, theirs),
    ]);

    expect(winners(results)).toBe(2);
  });
});

describe('plan change', () => {
  const STANDARD = 'STANDARD' as never;
  const BASIC = 'BASIC' as never;

  it('refuses a downgrade with students in excess and accepts it after suspending', async () => {
    await students.changePlan.execute(org, STANDARD);
    const [first, second] = await seedStudents(api, org, 'ACTIVE', 12);
    await seedStudents(api, org, 'PENDING', 4);

    await expect(students.changePlan.execute(org, BASIC)).rejects.toMatchObject(
      {
        status: 409,
        errorCode: 'plan_limit_exceeded',
      },
    );
    expect(await subscription()).toMatchObject({
      plan: 'STANDARD',
      students: { active: 12 },
    });

    await students.suspend.execute(org, first);
    await students.suspend.execute(org, second);
    await students.changePlan.execute(org, BASIC);

    expect(await subscription()).toMatchObject({
      plan: 'BASIC',
      students: { active: 10, limit: 10, available: 0 },
    });
  });

  it('never ends above the limit when a downgrade races an activation', async () => {
    for (let round = 0; round < 10; round++) {
      await api.query('DELETE FROM students');
      await students.changePlan.execute(org, STANDARD);
      await seedStudents(api, org, 'ACTIVE', 10);
      const [pending] = await seedStudents(api, org, 'PENDING', 1);
      const operations = [
        () => students.activate.execute(org, pending),
        () => students.changePlan.execute(org, BASIC),
      ];
      if (round % 2) operations.reverse();

      const results = await Promise.allSettled(operations.map((run) => run()));

      expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
      const { students: seats } = await subscription();
      expect(seats.active).toBeLessThanOrEqual(seats.limit);
    }
  });
});

describe('isolation', () => {
  it('treats a student of another organization as unknown', async () => {
    const other = await createTenant(api, { email: 'bia@example.com' });
    const [active] = await seedStudents(api, other.organizationId, 'ACTIVE', 1);
    const [pending] = await seedStudents(
      api,
      other.organizationId,
      'PENDING',
      1,
    );
    const [suspended] = await seedStudents(
      api,
      other.organizationId,
      'SUSPENDED',
      1,
    );
    const unknown = { status: 404 };

    await expect(students.suspend.execute(org, active)).rejects.toMatchObject(
      unknown,
    );
    await expect(students.activate.execute(org, pending)).rejects.toMatchObject(
      { errorCode: 'link_invalid' },
    );
    await expect(
      students.reactivate.execute(org, suspended),
    ).rejects.toMatchObject(unknown);
    expect(await countByStatus(api, other.organizationId)).toEqual({
      ACTIVE: 1,
      PENDING: 1,
      SUSPENDED: 1,
    });
  });

  it('keeps the email unique inside each organization only', async () => {
    const other = await createTenant(api, { email: 'bia@example.com' });
    await students.register.execute(org, newStudent('joao@example.com'));

    await expect(
      students.register.execute(org, newStudent(' JOAO@example.com ')),
    ).rejects.toMatchObject({ errorCode: 'student_email_taken' });
    await expect(
      students.register.execute(
        other.organizationId,
        newStudent('joao@example.com'),
      ),
    ).resolves.toMatchObject({ inviteSent: true });
  });

  it('answers only about the organization of the session', async () => {
    const other = await createTenant(api, { email: 'bia@example.com' });
    await seedStudents(api, other.organizationId, 'ACTIVE', 5);

    const response = await api.request(
      'GET',
      `/organization/subscription?organizationId=${other.organizationId}`,
      { token, headers: { 'x-organization-id': other.organizationId } },
    );

    expect(response.body.students.active).toBe(0);
  });

  it('accepts no route that changes plan or status', async () => {
    const response = await api.request('POST', '/organization/subscription', {
      token,
      body: { plan: 'STANDARD', status: 'ACTIVE' },
    });

    expect(response.status).toBe(404);
    expect(await subscription()).toMatchObject({
      plan: 'BASIC',
      status: 'ACTIVE',
    });
  });
});
