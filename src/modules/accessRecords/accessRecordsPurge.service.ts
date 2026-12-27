import {
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnModuleDestroy,
} from '@nestjs/common';
import { describeFailure } from '@shared/filters/failure';
import { AccessRecordsRepository } from '@shared/repository/accessRecords.repository';

export const PURGE_INTERVAL_MS = 60 * 60 * 1000;

/** Discards the expired records: when the API starts and every hour. */
@Injectable()
export class AccessRecordsPurgeService
  implements OnApplicationBootstrap, OnModuleDestroy
{
  private readonly logger = new Logger(AccessRecordsPurgeService.name);
  private timer?: NodeJS.Timeout;

  constructor(private readonly repository: AccessRecordsRepository) {}

  async onApplicationBootstrap(): Promise<void> {
    this.timer = setInterval(() => void this.execute(), PURGE_INTERVAL_MS);
    this.timer.unref();
    await this.execute();
  }

  onModuleDestroy(): void {
    clearInterval(this.timer);
  }

  /** May run twice, or in two replicas. A failure waits for the next hour. */
  async execute(): Promise<void> {
    try {
      await this.repository.deleteExpired();
    } catch (error) {
      this.logger.error({
        category: 'access_record.purge_failed',
        failure: describeFailure(error),
      });
    }
  }
}
