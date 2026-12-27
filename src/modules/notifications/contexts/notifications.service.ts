import { Injectable } from '@nestjs/common';
import {
  NotificationsRepository,
  NotificationType,
  type NotificationRow,
} from '@shared/repository/notifications.repository';
import type { NotificationsDto } from '../notifications.schema';

const LIMIT = 50;

/** What the students did, for the personal who was away. */
@Injectable()
export class NotificationsService {
  constructor(private readonly repository: NotificationsRepository) {}

  async list(organizationId: string): Promise<NotificationsDto> {
    const [rows, seenAt] = await Promise.all([
      this.repository.latest(organizationId, LIMIT),
      this.repository.seenAt(organizationId),
    ]);
    // Weight and height given in the anamnesis are not news of their own.
    const instant = (row: NotificationRow) =>
      `${row.studentId} ${row.at.getTime()}`;
    const answered = new Set(
      rows
        .filter((row) => row.type === NotificationType.ANAMNESIS_ANSWERED)
        .map(instant),
    );
    const told = rows.filter(
      (row) =>
        row.type !== NotificationType.MEASUREMENT_RECORDED ||
        !answered.has(instant(row)),
    );
    const items = told.map((row) => ({
      ...row,
      at: row.at.toISOString(),
      unread: !seenAt || row.at > seenAt,
    }));
    return { unread: items.filter((item) => item.unread).length, items };
  }

  async markSeen(organizationId: string): Promise<void> {
    await this.repository.markSeen(organizationId, new Date());
  }
}
