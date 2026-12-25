import { Module, type OnModuleInit } from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import type { FastifyInstance } from 'fastify';
import { DIRECT_UPLOADS } from '@shared/exercises/media';
import { FilesController } from './files.controller';

/** Development and tests only: deployed environments use the bucket. */
@Module({ controllers: [FilesController] })
export class FilesModule implements OnModuleInit {
  constructor(private readonly adapterHost: HttpAdapterHost) {}

  /** Leaves the body of an upload unread. Only for the accepted types. */
  onModuleInit() {
    const fastify =
      this.adapterHost.httpAdapter.getInstance() as FastifyInstance;
    fastify.addContentTypeParser(
      Object.keys(DIRECT_UPLOADS),
      (_request, _payload, done) => done(null),
    );
  }
}
