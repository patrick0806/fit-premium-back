import {
  type CallHandler,
  type ExecutionContext,
  Injectable,
  Logger,
  type NestInterceptor,
} from '@nestjs/common';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { Observable, tap } from 'rxjs';

import { HEADERS } from '@shared/constants';
import { getHeader } from '@shared/utils';
import { pathOf } from '@shared/utils/pathOf.util';

/** Records the successful requests, without touching their answers. */
@Injectable()
export class LogResponseInterceptor implements NestInterceptor {
  private logger = new Logger('Success Request Interceptor');

  intercept(
    context: ExecutionContext,
    next: CallHandler<any>,
  ): Observable<any> {
    return next.handle().pipe(
      tap(() => {
        const http = context.switchToHttp();
        const request = http.getRequest<FastifyRequest>();

        if (!request.url.includes('health')) {
          this.logger.log({
            category: 'http.request.success',
            level: 'info',
            timestamp: new Date().toISOString(),
            transactionId: getHeader(request.headers, HEADERS.TRANSACTION_ID),
            path: pathOf(request.url),
            method: request.method,
            // Set by the framework before the handler runs.
            statusCode: http.getResponse<FastifyReply>().statusCode,
          });
        }
      }),
    );
  }
}
