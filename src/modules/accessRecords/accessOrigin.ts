import type { FastifyRequest } from 'fastify';

export interface AccessOrigin {
  ip: string;
  sourcePort: number | null;
}

type OriginRequest = Pick<FastifyRequest, 'ip' | 'headers' | 'socket'>;

const PORT = /^[1-9]\d{0,4}$/;

const portOf = (value: unknown): number | null => {
  const text = typeof value === 'number' ? String(value) : value;
  return typeof text === 'string' && PORT.test(text) && Number(text) <= 65535
    ? Number(text)
    : null;
};

/** IPv4 as such when it comes inside IPv6, and without the network zone. */
export const normalizeIp = (ip: string) =>
  ip.replace(/^::ffff:(?=\d+\.\d+\.\d+\.\d+$)/i, '').replace(/%.*$/, '');

/**
 * Where a request came from. `request.ip` already counts the trusted proxies.
 * The port of the client is lost behind a proxy unless it sends it in a header
 * of its own, overwriting whatever the client sent.
 */
export class AccessOriginReader {
  constructor(
    private readonly proxies: number,
    private readonly portHeader?: string,
  ) {}

  static fromEnvironment(env: NodeJS.ProcessEnv): AccessOriginReader {
    return new AccessOriginReader(
      Number(env.TRUST_PROXY ?? 0),
      env.CLIENT_PORT_HEADER?.toLowerCase() || undefined,
    );
  }

  get readsPort(): boolean {
    return this.proxies === 0 || this.portHeader !== undefined;
  }

  read(request: OriginRequest): AccessOrigin {
    return { ip: normalizeIp(request.ip), sourcePort: this.portFrom(request) };
  }

  private portFrom(request: OriginRequest): number | null {
    if (this.proxies === 0) return portOf(request.socket?.remotePort);
    // Without a trusted header, a port sent by the client is not believed.
    return this.portHeader ? portOf(request.headers[this.portHeader]) : null;
  }
}
