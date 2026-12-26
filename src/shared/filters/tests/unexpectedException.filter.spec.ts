import { Logger } from '@nestjs/common';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { describeFailure } from '../failure';
import { UnexpectedExceptionFilter } from '../unexpectedException.filter';

/** As Drizzle builds it: the parameters are part of the message. */
function queryError() {
  const cause = Object.assign(new Error('violates check: joao@example.com'), {
    code: '23514',
  });
  return new Error(
    'Failed query: insert into students\nparams: João,joao@example.com\n    at 11987654321 (x:1:1)',
    { cause },
  );
}

function answer(exception: unknown, routeUrl?: string) {
  const response = { code: vi.fn().mockReturnThis(), send: vi.fn() };
  const host = {
    switchToHttp: () => ({
      getRequest: () => ({
        url: '/api/v1/students/abc?search=joao',
        method: 'POST',
        headers: {},
        routeOptions: routeUrl ? { url: routeUrl } : undefined,
      }),
      getResponse: () => response,
    }),
  };
  new UnexpectedExceptionFilter().catch(exception, host as never);
  return response;
}

describe('UnexpectedExceptionFilter', () => {
  afterEach(() => vi.restoreAllMocks());

  it('answers the usual envelope and logs where, never what', () => {
    const log = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => {});

    const response = answer(queryError(), '/api/v1/students/:id');

    expect(response.code).toHaveBeenCalledWith(500);
    expect(response.send.mock.calls[0][0]).toMatchObject({
      status: 500,
      message: 'Internal server error',
      path: '/api/v1/students/abc',
    });
    const [entry] = log.mock.calls[0] as [Record<string, any>];
    expect(entry).toMatchObject({
      path: '/api/v1/students/:id',
      failure: { type: 'Error', cause: { code: '23514' } },
    });
    expect(entry.failure.stack[0]).toContain('unexpectedException.filter.spec');
    const written = JSON.stringify([entry, response.send.mock.calls]);
    for (const secret of ['joao', 'João', '11987654321', 'Failed query']) {
      expect(written).not.toContain(secret);
    }
  });

  it('keeps the status of a refusal made by the server', () => {
    vi.spyOn(Logger.prototype, 'error').mockImplementation(() => {});

    const response = answer(
      Object.assign(new Error('Body is not valid JSON: {"password'), {
        statusCode: 400,
      }),
    );

    expect(response.send.mock.calls[0][0]).toMatchObject({
      status: 400,
      message: 'Bad Request',
    });
  });

  it('describes what is not an error, and ignores an unusual code', () => {
    expect(describeFailure('joao@example.com')).toEqual({
      type: 'string',
      stack: [],
    });
    const odd = Object.assign(new TypeError(''), { code: 'joao@example.com' });
    expect(describeFailure(odd)).not.toHaveProperty('code');
  });
});
