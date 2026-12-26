import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  configureApp,
  createHttpAdapter,
} from '../../src/config/app/configureApp';

// Called as a function: decorator syntax is not transformed under `test/`.
class EmptyModule {}
Module({})(EmptyModule);

/** The same wiring `main.ts` uses, without the rest of the application. */
async function docsStatus(stage: string) {
  vi.stubEnv('NODE_ENV', stage);
  const app = await NestFactory.create<NestFastifyApplication>(
    EmptyModule,
    createHttpAdapter(),
    { logger: false },
  );
  await configureApp(app);
  await app.init();
  await app.getHttpAdapter().getInstance().ready();
  const response = await app
    .getHttpAdapter()
    .getInstance()
    .inject({ method: 'GET', url: '/api/docs' });
  await app.close();
  return response;
}

describe('technical documentation', () => {
  afterEach(() => vi.unstubAllEnvs());

  it.each(['hml', 'prod'])('does not exist in %s', async (stage) => {
    expect((await docsStatus(stage)).statusCode).toBe(404);
  });

  it.each(['dev', 'test'])('is served in %s, with no personal data', async (stage) => {
    const response = await docsStatus(stage);

    expect(response.statusCode).toBe(200);
    expect(response.body).not.toMatch(/nicezi|patrick|gmail/i);
  });
});
