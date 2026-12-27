import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PasswordHasher } from '@nestjs/authentication';
import { InjectDisk, type StorageDisk } from '@nestjs/storage';
import { listOrganizationFiles } from '@modules/organizations/deletion/organizationFiles';
import { DataDeletionMailer } from '@shared/mail/dataDeletion.mailer';
import {
  DataDeletionRepository,
  DataExportRepository,
  OrganizationsRepository,
  UsersRepository,
} from '@shared/repository';
import { passwordIncorrect } from '@shared/validation/accountErrors';
import { organizationNameMismatch } from '../../dataDeletion.errors';
import type { ScheduleDeletionDto } from '../../dataDeletion.schema';

export const GRACE_PERIOD_MS = 7 * 24 * 60 * 60 * 1000;

/** What the owner asks about the deletion of their own organization. */
@Injectable()
export class OrganizationDeletionRequestService {
  constructor(
    private readonly requests: DataDeletionRepository,
    private readonly exports: DataExportRepository,
    private readonly organizations: OrganizationsRepository,
    private readonly users: UsersRepository,
    private readonly passwordHasher: PasswordHasher,
    private readonly mailer: DataDeletionMailer,
    @InjectDisk('files') private readonly disk: StorageDisk,
  ) {}

  async status(organizationId: string) {
    const at = await this.requests.scheduledFor(organizationId);
    return { scheduledFor: at?.toISOString() ?? null };
  }

  /** What would be erased. Changes nothing. */
  async preview(organizationId: string) {
    const data = await this.exports.organization(organizationId);
    const files = await listOrganizationFiles(this.disk, organizationId);
    return {
      name: data?.organization.name ?? '',
      students: data?.students.length ?? 0,
      sessions:
        data?.students.reduce((sum, one) => sum + one.sessions.length, 0) ?? 0,
      files: files.length,
    };
  }

  /** Repeating keeps the first date and sends nothing. */
  async schedule(
    organizationId: string,
    userId: string,
    { currentPassword, organizationName }: ScheduleDeletionDto,
    now = new Date(),
  ) {
    await this.confirmPassword(userId, currentPassword);
    const organization = await this.organizations.findById(organizationId);
    if (organization?.name !== organizationName) {
      throw organizationNameMismatch();
    }
    const at = new Date(now.getTime() + GRACE_PERIOD_MS);
    if (await this.requests.schedule(organizationId, at)) {
      const emails = await this.requests.ownerEmails(organizationId);
      await this.mailer.scheduled(emails, at);
    }
    return this.status(organizationId);
  }

  async cancel(organizationId: string) {
    if (await this.requests.cancel(organizationId)) {
      const emails = await this.requests.ownerEmails(organizationId);
      await this.mailer.canceled(emails);
    }
    return this.status(organizationId);
  }

  /** Built for the answer only: nothing is written or logged. */
  async export(organizationId: string, userId: string, password: string) {
    await this.confirmPassword(userId, password);
    const data = await this.exports.organization(organizationId);
    return { generatedAt: new Date(), id: organizationId, ...data };
  }

  private async confirmPassword(userId: string, password: string) {
    const user = await this.users.findById(userId);
    if (!user) {
      throw new UnauthorizedException();
    }
    if (!(await this.passwordHasher.verify(password, user.password))) {
      throw passwordIncorrect();
    }
  }
}
