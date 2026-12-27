import { describe, expect, it } from 'vitest';
import { AccessOriginReader } from '../accessOrigin';

const request = (
  ip: string,
  { headers = {}, remotePort }: { headers?: object; remotePort?: number } = {},
) => ({ ip, headers, socket: { remotePort } }) as never;

describe('AccessOriginReader', () => {
  it.each([
    ['203.0.113.10', '203.0.113.10'],
    ['::ffff:203.0.113.10', '203.0.113.10'],
    ['2001:db8::1', '2001:db8::1'],
    ['fe80::1%en0', 'fe80::1'],
  ])('reads %s as %s', (ip, expected) => {
    expect(new AccessOriginReader(0).read(request(ip)).ip).toBe(expected);
  });

  it('uses the port of the connection when nothing is in front', () => {
    const reader = new AccessOriginReader(0, 'x-client-port');

    expect(
      reader.read(
        request('203.0.113.10', {
          remotePort: 50123,
          headers: { 'x-client-port': '1' },
        }),
      ).sourcePort,
    ).toBe(50123);
    expect(reader.read(request('203.0.113.10')).sourcePort).toBeNull();
  });

  it('believes only the configured header behind a proxy', () => {
    const sent = { headers: { 'x-client-port': '50123' }, remotePort: 9 };

    expect(
      new AccessOriginReader(1, 'x-client-port').read(request('::1', sent))
        .sourcePort,
    ).toBe(50123);
    expect(
      new AccessOriginReader(1).read(request('::1', sent)).sourcePort,
    ).toBeNull();
  });

  it.each(['0', '65536', '-1', '80, 90', 'abc', '', ['80', '90'], undefined])(
    'leaves out the port %j',
    (value) => {
      const headers = { 'x-client-port': value };

      expect(
        new AccessOriginReader(1, 'x-client-port').read(
          request('::1', { headers }),
        ).sourcePort,
      ).toBeNull();
    },
  );

  it('comes from the environment, where empty means not set', () => {
    const from = (env: object) =>
      AccessOriginReader.fromEnvironment(env as NodeJS.ProcessEnv);

    expect(from({}).readsPort).toBe(true);
    expect(from({ TRUST_PROXY: '1', CLIENT_PORT_HEADER: '' }).readsPort).toBe(
      false,
    );
    expect(
      from({ TRUST_PROXY: '1', CLIENT_PORT_HEADER: 'X-Client-Port' }).read(
        request('::1', { headers: { 'x-client-port': '443' } }),
      ).sourcePort,
    ).toBe(443);
  });
});
