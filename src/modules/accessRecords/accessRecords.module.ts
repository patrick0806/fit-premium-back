import { Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { AccessRecordsRepository } from '@shared/repository';
import { AccessOriginReader } from './accessOrigin';
import { AccessRecordsInterceptor } from './accessRecords.interceptor';
import { AccessRecordsService } from './accessRecords.service';
import { AccessRecordsPurgeService } from './accessRecordsPurge.service';

/** No controller: nothing in the API reads these records. */
@Module({
  providers: [
    AccessRecordsRepository,
    AccessRecordsService,
    AccessRecordsPurgeService,
    {
      provide: AccessOriginReader,
      useFactory: () => AccessOriginReader.fromEnvironment(process.env),
    },
    { provide: APP_INTERCEPTOR, useClass: AccessRecordsInterceptor },
  ],
})
export class AccessRecordsModule {}
