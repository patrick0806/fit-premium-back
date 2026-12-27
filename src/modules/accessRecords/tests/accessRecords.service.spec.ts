import { Logger } from '@nestjs/common';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AccessOriginReader } from '../accessOrigin';
import { AccessRecordsService } from '../accessRecords.service';

const ID = '11111111-1111-4111-8111-111111111111';
const IP = '203.0.113.10';
const tokenOf = (sub: string) =>
  `h.${Buffer.from(JSON.stringify({ sub })).toString('base64url')}.s`;
const request = { ip: IP, headers: {}, socket: { remotePort: 50123 } } as never;

const build = (insert = vi.fn(), origin = new AccessOriginReader(0)) => ({
  insert,
  service: new AccessRecordsService({ insert } as never, origin),
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe('AccessRecordsService', () => {
  it.each([
    ['user', ID],
    ['student', `student:${ID}`],
  ])('records a %s with the origin and nothing else', async (type, subject) => {
    const { service, insert } = build();

    await service.record(tokenOf(subject), request);

    expect(insert.mock.calls).toEqual([
      [{ ip: IP, sourcePort: 50123, accountType: type, accountId: ID }],
    ]);
  });

  it('lets the person go on when it fails, without data in the log', async () => {
    const error = vi
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => {});
    const { service } = build(
      vi.fn().mockRejectedValue(
        Object.assign(new Error(`insert ${IP} ${ID} 50123`), {
          code: '23514',
        }),
      ),
    );

    await expect(service.record(tokenOf(ID), request)).resolves.toBeUndefined();

    const logged = JSON.stringify(error.mock.calls);
    expect(logged).toContain('access_record.write_failed');
    expect(logged).toContain('23514');
    for (const secret of [IP, ID, '50123']) {
      expect(logged).not.toContain(secret);
    }
  });

  it('also goes on with a token it cannot read', async () => {
    vi.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    const { service, insert } = build();

    await expect(service.record('broken', request)).resolves.toBeUndefined();
    expect(insert).not.toHaveBeenCalled();
  });

  it.each([
    ['prod', new AccessOriginReader(1), 1],
    ['hml', new AccessOriginReader(1), 1],
    ['prod', new AccessOriginReader(1, 'x-client-port'), 0],
    ['dev', new AccessOriginReader(1), 0],
  ])('in %s, warns when the port is not read', (stage, origin, times) => {
    vi.stubEnv('NODE_ENV', stage);
    const warn = vi
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => {});

    build(vi.fn(), origin).service.onApplicationBootstrap();

    expect(warn).toHaveBeenCalledTimes(times);
  });
});
