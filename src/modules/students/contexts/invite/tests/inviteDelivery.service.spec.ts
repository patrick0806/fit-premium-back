import { describe, expect, it, vi } from 'vitest';
import { AREA, fakeStudent } from '../../tests/fakeStudent';
import { InviteDeliveryService } from '../inviteDelivery.service';

const NOW = new Date('2026-03-01T10:00:00Z');

const setup = ({ token = 'tok' as string | null, fails = false } = {}) => {
  const links = { issue: vi.fn().mockResolvedValue(token), consume: vi.fn() };
  const mailer = {
    sendInvite: vi.fn(async () => {
      if (fails) throw new Error('joao@example.com refused');
    }),
  };
  const service = new InviteDeliveryService(
    { of: vi.fn().mockResolvedValue(AREA) } as never,
    links as never,
    mailer as never,
  );
  return {
    links,
    mailer,
    send: () => service.sendByEmail('org', fakeStudent(), NOW),
  };
};

describe('InviteDeliveryService', () => {
  it('sends a link of 24 hours, keeping a link of the last minute', async () => {
    const { links, mailer, send } = setup();

    await expect(send()).resolves.toBe('sent');
    expect(links.issue).toHaveBeenCalledWith(
      {
        studentId: 's1',
        purpose: 'INVITE_EMAIL',
        email: 'joao@example.com',
        createdAt: NOW,
        expiresAt: new Date('2026-03-02T10:00:00Z'),
      },
      new Date('2026-03-01T09:59:00Z'),
    );
    expect(mailer.sendInvite).toHaveBeenCalledWith('joao@example.com', {
      brandName: 'Studio Ana',
      url: 'https://app.test/p/abc123abc123/aluno/convite?token=tok',
    });
  });

  it('sends nothing within a minute of the previous invite', async () => {
    const { mailer, send } = setup({ token: null });

    await expect(send()).resolves.toBe('too_soon');
    expect(mailer.sendInvite).not.toHaveBeenCalled();
  });

  it('removes the link of a mail that failed', async () => {
    const { links, send } = setup({ fails: true });

    await expect(send()).resolves.toBe('failed');
    expect(links.consume).toHaveBeenCalledWith('tok');
  });
});
