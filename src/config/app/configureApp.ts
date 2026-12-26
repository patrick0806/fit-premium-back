import { StandardSchemaValidationPipe, VersioningType } from '@nestjs/common';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import fastifyCookie from '@fastify/cookie';
import { ValidationException } from '@shared/exceptions';
import { ValidationExceptionFilter } from '@shared/filters/validationException.filter';
import { HttpExceptionFilter, UnexpectedExceptionFilter } from '@shared/filters';
import { DocumentationConfig } from '@config/documentation/documentation.config';
import { LogResponseInterceptor } from '@shared/interceptors/logResponseInterceptor';

/**
 * `TRUST_PROXY` is the number of reverse proxies in front of the API. With it,
 * the client IP used by the rate limits comes from `X-Forwarded-For`; without
 * it the header is ignored, so a direct caller cannot choose its own IP.
 */
export function createHttpAdapter(): FastifyAdapter {
  const hops = Number(process.env.TRUST_PROXY ?? 0);
  return new FastifyAdapter({
    trustProxy: hops > 0 ? (_address: string, hop: number) => hop < hops : false,
  });
}

/**
 * Global HTTP configuration shared by `main.ts` and the e2e harness, so tests
 * exercise the same prefix, validation, filters, docs and security wiring.
 * `CORS_ORIGIN` is validated by the environment schema and is the only origin
 * trusted for browser requests, in every environment.
 */
export async function configureApp(app: NestFastifyApplication): Promise<void> {
  const frontendOrigin = new URL(process.env.CORS_ORIGIN!).origin;

  // @fastify/cookie types its own Fastify instance; the cast bridges the Nest adapter type.
  await app.register(fastifyCookie as unknown as Parameters<typeof app.register>[0]);

  app.setGlobalPrefix('/api');
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });

  // The map of the API is for who develops it, never published.
  if (['dev', 'test'].includes(process.env.NODE_ENV ?? '')) {
    new DocumentationConfig().setupApiReference(`/api/docs`, app);
  }

  app.useGlobalPipes(
    new StandardSchemaValidationPipe({
      exceptionFactory: (issues) => new ValidationException(issues),
    }),
  );
  // Nest tries them from the last to the first: the one for anything goes first.
  app.useGlobalFilters(
    new UnexpectedExceptionFilter(),
    new ValidationExceptionFilter(),
    new HttpExceptionFilter(),
  );
  app.useGlobalInterceptors(new LogResponseInterceptor());

  app.useSecurityHeaders();
  app.enableCsrfProtection({ trustedOrigins: [frontendOrigin] });
  app.enableCors({
    origin: frontendOrigin,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  });
}
