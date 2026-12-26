import { Logger } from '@nestjs/common';
import { firstValueFrom, of } from 'rxjs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LogResponseInterceptor } from '../logResponseInterceptor';

function intercept(statusCode: number, body: unknown, url = '/api/v1/a?b=c') {
  const context = {
    switchToHttp: () => ({
      getRequest: () => ({ url, method: 'POST', headers: {} }),
      getResponse: () => ({ statusCode }),
    }),
  };
  return firstValueFrom(
    new LogResponseInterceptor().intercept(context as never, {
      handle: () => of(body),
    }),
  );
}

describe('LogResponseInterceptor', () => {
  afterEach(() => vi.restoreAllMocks());

  it.each([
    [200, { data: [1], total: 1 }],
    [201, { id: 'a' }],
    [204, undefined],
  ])('records status %i and leaves the answer alone', async (status, body) => {
    const log = vi.spyOn(Logger.prototype, 'log').mockImplementation(() => {});

    await expect(intercept(status, body)).resolves.toBe(body);
    expect(log).toHaveBeenCalledWith(
      expect.objectContaining({ statusCode: status, path: '/api/v1/a' }),
    );
  });

  it('records nothing for the health check', async () => {
    const log = vi.spyOn(Logger.prototype, 'log').mockImplementation(() => {});

    await intercept(200, {}, '/api/v1/health');

    expect(log).not.toHaveBeenCalled();
  });
});
