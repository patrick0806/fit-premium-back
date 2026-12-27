import {
  Injectable,
  Logger,
  type OnApplicationBootstrap,
} from '@nestjs/common';
import type { FastifyRequest } from 'fastify';
import { EnviromentStage } from '@shared/interfaces';
import { describeFailure } from '@shared/filters/failure';
import { AccessRecordsRepository } from '@shared/repository/accessRecords.repository';
import { studentIdOf } from '@shared/students/subject';
import { subjectOf } from '@shared/utils/subjectOf.util';
import { AccessOriginReader } from './accessOrigin';

const DEPLOYED: string[] = [EnviromentStage.HML, EnviromentStage.PRODUCTION];

/** Keeps when and from where each access was granted, as the law requires. */
@Injectable()
export class AccessRecordsService implements OnApplicationBootstrap {
  private readonly logger = new Logger(AccessRecordsService.name);

  constructor(
    private readonly repository: AccessRecordsRepository,
    private readonly origin: AccessOriginReader,
  ) {}

  onApplicationBootstrap() {
    if (
      DEPLOYED.includes(process.env.NODE_ENV ?? '') &&
      !this.origin.readsPort
    ) {
      this.logger.warn({
        category: 'access_record.port_unavailable',
        message: 'Access records have no source port: set CLIENT_PORT_HEADER',
      });
    }
  }

  /**
   * Never refuses the access: a renewal has already spent the cookie, and
   * failing here would end the session of someone in the middle of a workout.
   */
  async record(accessToken: string, request: FastifyRequest): Promise<void> {
    try {
      const subject = subjectOf(accessToken);
      const studentId = studentIdOf(subject);
      await this.repository.insert({
        ...this.origin.read(request),
        accountType: studentId === null ? 'user' : 'student',
        accountId: studentId ?? subject,
      });
    } catch (error) {
      this.logger.error({
        category: 'access_record.write_failed',
        failure: describeFailure(error),
      });
    }
  }
}
