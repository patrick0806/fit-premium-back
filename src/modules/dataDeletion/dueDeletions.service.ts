import {
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnModuleDestroy,
} from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { InjectDisk, type StorageDisk } from '@nestjs/storage';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { OrganizationDeletionRepository } from '@modules/organizations/deletion/organizationDeletion.repository';
import { OrganizationDeletionService } from '@modules/organizations/deletion/organizationDeletion.service';
import { describeFailure } from '@shared/filters/failure';
import { DataDeletionMailer } from '@shared/mail/dataDeletion.mailer';
import { DataDeletionRepository } from '@shared/repository';

export const DUE_DELETIONS_INTERVAL_MS = 60 * 60 * 1000;

/** Erases what came due: when the API starts and every hour. */
@Injectable()
export class DueDeletionsService
  implements OnApplicationBootstrap, OnModuleDestroy
{
  private readonly logger = new Logger(DueDeletionsService.name);
  private readonly organizations: OrganizationDeletionRepository;
  private readonly deletion: OrganizationDeletionService;
  private timer?: NodeJS.Timeout;

  constructor(
    private readonly requests: DataDeletionRepository,
    private readonly mailer: DataDeletionMailer,
    @InjectDrizzle() db: NodePgDatabase,
    @InjectDisk('files') disk: StorageDisk,
  ) {
    this.organizations = new OrganizationDeletionRepository(db);
    this.deletion = new OrganizationDeletionService(this.organizations, disk);
  }

  async onApplicationBootstrap(): Promise<void> {
    this.timer = setInterval(
      () => void this.execute(),
      DUE_DELETIONS_INTERVAL_MS,
    );
    this.timer.unref();
    await this.execute();
  }

  onModuleDestroy(): void {
    clearInterval(this.timer);
  }

  /** May run twice, or in two replicas. A failure waits for the next hour. */
  async execute(now = new Date()): Promise<void> {
    await this.attempt(async () => {
      for (const id of await this.requests.dueIds(now)) {
        await this.attempt(() => this.erase(id, now));
      }
      for (const pending of await this.requests.pendingFiles()) {
        await this.attempt(() => this.removeFiles(pending));
      }
    });
  }

  private async erase(requestId: string, now: Date) {
    const removed = await this.organizations.removeScheduled(requestId, now);
    if (!removed) return;
    // Codes only: what is needed to redo it after a backup is restored.
    this.logger.log({
      category: 'data_deletion.organization_erased',
      organizationId: removed.organizationId,
    });
    await this.mailer.done(removed.emails);
  }

  private async removeFiles(pending: { id: string; organizationId: string }) {
    await this.deletion.deleteLeftoverFiles(pending.organizationId);
    await this.requests.filesDeleted(pending.id);
  }

  private async attempt(run: () => Promise<void>) {
    try {
      await run();
    } catch (error) {
      this.logger.error({
        category: 'data_deletion.failed',
        failure: describeFailure(error),
      });
    }
  }
}
