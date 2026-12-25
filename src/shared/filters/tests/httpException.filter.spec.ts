import { describe, expect, it, vi } from 'vitest';
import {
  type ArgumentsHost,
  ForbiddenException,
  type HttpException,
  NotFoundException,
} from '@nestjs/common';
import { HttpExceptionFilter } from '../httpException.filter';

function answer(exception: HttpException) {
  const send = vi.fn();
  const reply = { code: vi.fn(() => ({ send })) };
  const host = {
    switchToHttp: () => ({
      getRequest: () => ({ url: '/api/v1/organization', method: 'GET', headers: {} }),
      getResponse: () => reply,
    }),
  } as unknown as ArgumentsHost;
  const filter = new HttpExceptionFilter();
  vi.spyOn(filter['logger'], 'error').mockImplementation(() => undefined);
  filter.catch(exception as never, host);
  return JSON.parse(JSON.stringify(send.mock.calls[0][0]));
}

describe('HttpExceptionFilter', () => {
  it('copies the error code of the exception to `code`', () => {
    const body = answer(
      new ForbiddenException('Email address not verified', { errorCode: 'email_unverified' }),
    );
    expect(body).toMatchObject({ status: 403, code: 'email_unverified' });
  });

  it('keeps the envelope of an error without code', () => {
    const body = answer(new NotFoundException('Organization not found'));
    expect(Object.keys(body).sort()).toEqual(
      ['message', 'path', 'status', 'timestamp', 'transactionId'].sort(),
    );
  });
});
