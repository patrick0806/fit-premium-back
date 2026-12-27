import { describe, expect, it, vi } from 'vitest';
import { NotificationsService } from '../notifications.service';

const row = (at: string) => ({
  type: 'ANAMNESIS_ANSWERED',
  studentId: 's1',
  studentName: 'Lia',
  sessionId: null,
  at: new Date(at),
});

function service(seenAt: Date | null) {
  const repository = {
    latest: vi.fn().mockResolvedValue([row('2026-12-03'), row('2026-12-01')]),
    seenAt: vi.fn().mockResolvedValue(seenAt),
    markSeen: vi.fn(),
  };
  return {
    repository,
    service: new NotificationsService(repository as never),
  };
}

describe('notifications', () => {
  it('tells as unread only what came after the last visit', async () => {
    const { service: notifications, repository } = service(
      new Date('2026-12-02'),
    );

    const result = await notifications.list('org');

    expect(repository.latest).toHaveBeenCalledWith('org', 50);
    expect(result.unread).toBe(1);
    expect(result.items.map((item) => item.unread)).toEqual([true, false]);
  });

  it('counts everything before the first visit', async () => {
    await expect(service(null).service.list('org')).resolves.toMatchObject({
      unread: 2,
    });
  });

  it('marks only the own organization as seen', async () => {
    const { service: notifications, repository } = service(null);

    await notifications.markSeen('org');

    expect(repository.markSeen).toHaveBeenCalledWith('org', expect.any(Date));
  });
});
