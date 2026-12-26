import { expect } from 'vitest';
import type { TestApp } from './app';
import { png, preparePage, publish } from './brand';
import { createCoach, STUDENTS } from './studentFlow';
import { activeStudent, assign, content, createTemplate } from './training';

/** An organization with something in every table that can belong to it. */
export async function fullOrganization(api: TestApp, email: string) {
  const coach = await createCoach(api, email);
  const { token } = coach;
  const slug = email.split('@')[0] + '-personal';

  await preparePage(api, token, slug);
  coach.slug = slug;
  expect((await publish(api, token)).status).toBe(200);
  const media = await api.upload(
    token,
    await png(),
    'image/png',
    'a.png',
    '/organization/exercises/media/images',
  );
  expect(media.status).toBe(201);
  const exercise = await api.request('POST', '/organization/exercises', {
    token,
    body: {
      name: 'Agachamento',
      muscleGroup: 'QUADRICEPS',
      category: 'FREE_WEIGHT',
      mediaId: media.body.id,
    },
  });
  expect(exercise.status).toBe(201);
  await createTemplate(api, token, content(exercise.body.id));

  const student = await activeStudent(api, coach);
  const noted = await api.request('PUT', `${STUDENTS}/${student.id}/notes`, {
    token,
    body: { notes: `Observação de ${email}` },
  });
  expect(noted.status).toBeLessThan(300);
  const { plan } = await assign(
    api,
    token,
    student.id,
    content(exercise.body.id),
  );
  const session = await api.request('POST', '/student/training-sessions', {
    token: student.token,
    body: { workoutId: plan.workouts[0].id },
  });
  expect(session.status).toBe(201);
  await api.request('POST', `${STUDENTS}/${student.id}/suspend`, { token });
  await api.request('POST', `${STUDENTS}/${student.id}/reactivate`, { token });
  await api.request('POST', '/student-auth/password/forgot', {
    body: { slug: coach.slug, email: 'lia@example.com' },
  });
  // A link of the owner still to be used. Both mails leave after the answer:
  // wait for them, so no row appears later.
  await api.linkToken('lia@example.com', '/redefinir-senha');
  await api.request('POST', '/auth/password/forgot', { body: { email } });
  await api.linkToken(email, '/redefinir-senha');
  const [{ organization_id: organizationId }] = await api.query<{
    organization_id: string;
  }>('SELECT organization_id FROM users WHERE email = $1', [email]);
  return { coach, organizationId, slug, student };
}

/** Every row of every table, to compare before and after. */
export async function snapshot(api: TestApp) {
  const tables = await api.query<{ name: string }>(
    `SELECT table_name AS name FROM information_schema.tables
      WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
      ORDER BY 1`,
  );
  const rows: Record<string, string[]> = {};
  for (const { name } of tables) {
    const found = await api.query<{ row: string }>(
      `SELECT to_jsonb(t)::text AS row FROM "${name}" t ORDER BY 1`,
    );
    if (found.length) rows[name] = found.map((item) => item.row);
  }
  return rows;
}
