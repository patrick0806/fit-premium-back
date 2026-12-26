import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { STATUS_CODES } from 'node:http';

import { HEADERS } from '@shared/constants';
import { getHeader } from '@shared/utils';
import { pathOf } from '@shared/utils/pathOf.util';

import { Exception } from './exception';
import { describeFailure } from './failure';

/**
 * Everything the other filters do not catch. Neither the answer nor the log
 * carries the message of the error: the database one holds the query and its
 * parameters, such as email, phone and notes.
 */
@Catch()
export class UnexpectedExceptionFilter implements ExceptionFilter {
  private logger = new Logger('Unexpected Exception Filter');

  catch(exception: unknown, host: ArgumentsHost) {
    const context = host.switchToHttp();
    const request = context.getRequest<FastifyRequest>();
    const response = context.getResponse<FastifyReply>();
    const statusCode = statusOf(exception);
    const transactionId = getHeader(request.headers, HEADERS.TRANSACTION_ID);
    const error = STATUS_CODES[statusCode] ?? 'Internal Server Error';

    this.logger.error({
      category: `http.request.error.${statusCode >= 500 ? '5xx' : '4xx'}`,
      level: statusCode >= 500 ? 'error' : 'warn',
      timestamp: new Date().toISOString(),
      method: request.method,
      // The route as declared, so no identifier or search term goes along.
      path: request.routeOptions?.url ?? pathOf(request.url),
      statusCode,
      transactionId,
      failure: describeFailure(exception),
    });

    response
      .code(statusCode)
      .send(
        new Exception(
          statusCode,
          error,
          pathOf(request.url),
          transactionId,
          statusCode >= 500 ? 'Internal server error' : error,
        ),
      );
  }
}

/** A refusal of the server itself, such as a malformed body, keeps its status. */
function statusOf(exception: unknown): number {
  const status = (exception as { statusCode?: unknown } | null)?.statusCode;
  return typeof status === 'number' && status >= 400 && status < 500
    ? status
    : HttpStatus.INTERNAL_SERVER_ERROR;
}
