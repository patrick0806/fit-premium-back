import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { StudentLinkPurpose } from '../../src/config/database/schema';
import { StudentLinksRepository } from '../../src/shared/repository';
import { createTestApp, type TestApp } from './support/app';
import { createTenant, seedStudents } from './support/students';

describe('student single-use links', () => {
  let api: TestApp;
  let links: StudentLinksRepository;
  let studentId: string;

  beforeAll(async () => {
    api = await createTestApp();
    links = api.app.get(StudentLinksRepository, { strict: false });
  });

  beforeEach(async () => {
    await api.reset();
    const { organizationId } = await createTenant(api);
    [studentId] = await seedStudents(api, organizationId, 'PENDING', 1);
  });

  afterAll(() => api.close());

  const link = (purpose: StudentLinkPurpose, createdAt = new Date()) => ({
    studentId,
    purpose,
    email: 'aluno@example.com',
    createdAt,
    expiresAt: new Date(createdAt.getTime() + 2 * 60 * 60 * 1000),
  });

  it('stores only the hash of the token', async () => {
    const token = await links.issue(link(StudentLinkPurpose.INVITE_EMAIL));
    const rows = await api.query('SELECT * FROM student_links');

    expect(token).toHaveLength(43);
    expect(JSON.stringify(rows)).not.toContain(token);
    expect(await links.findByToken(token!)).toMatchObject({ studentId });
  });

  it('replaces only the previous link of the same purpose', async () => {
    const first = await links.issue(link(StudentLinkPurpose.INVITE_EMAIL));
    const other = await links.issue(link(StudentLinkPurpose.INVITE_WHATSAPP));
    const second = await links.issue(link(StudentLinkPurpose.INVITE_EMAIL));

    expect(await links.findByToken(first!)).toBeNull();
    expect(await links.findByToken(second!)).not.toBeNull();
    expect(await links.findByToken(other!)).not.toBeNull();
  });

  it('keeps a recent link to the same email when asked to', async () => {
    const now = Date.now();
    const minuteAgo = new Date(now - 60_000);
    const issue = (email = 'aluno@example.com') =>
      links.issue(
        { ...link(StudentLinkPurpose.INVITE_EMAIL), email },
        minuteAgo,
      );

    const results = await Promise.all([issue(), issue(), issue()]);
    expect(results.filter(Boolean)).toHaveLength(1);
    expect(await issue('outro@example.com')).not.toBeNull();
  });

  it('consumes a link a single time', async () => {
    const token = await links.issue(link(StudentLinkPurpose.PASSWORD_RESET));
    const results = await Promise.all([
      links.consume(token!),
      links.consume(token!),
    ]);

    expect(results.sort()).toEqual([false, true]);
  });
});
