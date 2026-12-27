import {
  type CallHandler,
  type ExecutionContext,
  Injectable,
  type NestInterceptor,
} from '@nestjs/common';
import type { FastifyRequest } from 'fastify';
import { mergeMap, type Observable } from 'rxjs';
import { AccessRecordsService } from './accessRecords.service';

const accessTokenOf = (body: unknown): string | undefined => {
  const token = (body as { accessToken?: unknown } | null | undefined)
    ?.accessToken;
  return typeof token === 'string' ? token : undefined;
};

/**
 * Every answer that grants access, on any route, present or future: they all
 * carry `accessToken` at the top level. The answer is never changed.
 */
@Injectable()
export class AccessRecordsInterceptor implements NestInterceptor {
  constructor(private readonly service: AccessRecordsService) {}

  intercept(
    context: ExecutionContext,
    next: CallHandler<unknown>,
  ): Observable<unknown> {
    return next.handle().pipe(
      mergeMap(async (body) => {
        const token = accessTokenOf(body);
        if (token) {
          const request = context.switchToHttp().getRequest<FastifyRequest>();
          await this.service.record(token, request);
        }
        return body;
      }),
    );
  }
}
