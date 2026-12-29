import { Injectable, Logger } from '@nestjs/common';
import { StudentLinkPurpose, type Student } from '@config/database/schema';
import { StudentMailer } from '@shared/mail/student.mailer';
import { StudentLinksRepository } from '@shared/repository';
import { StudentAreaService } from '@shared/students/studentArea.service';

export const INVITE_TTL_MS = 24 * 60 * 60 * 1000;
/** Minimum time between two invites to the same email. */
export const INVITE_INTERVAL_MS = 60 * 1000;

export type InviteDelivery = 'sent' | 'failed' | 'too_soon';

@Injectable()
export class InviteDeliveryService {
  private readonly logger = new Logger(InviteDeliveryService.name);

  constructor(
    private readonly studentAreaService: StudentAreaService,
    private readonly studentLinksRepository: StudentLinksRepository,
    private readonly studentMailer: StudentMailer,
  ) {}

  /**
   * A new link by email, replacing the previous one. When the mail fails the
   * link is removed: the invite reads as not sent and can be sent right away.
   */
  async sendByEmail(
    organizationId: string,
    student: Student,
    now: Date = new Date(),
  ): Promise<InviteDelivery> {
    const area = await this.studentAreaService.of(organizationId);
    const token = await this.studentLinksRepository.issue(
      {
        studentId: student.id,
        purpose: StudentLinkPurpose.INVITE_EMAIL,
        email: student.email,
        createdAt: now,
        expiresAt: new Date(now.getTime() + INVITE_TTL_MS),
      },
      new Date(now.getTime() - INVITE_INTERVAL_MS),
    );
    if (!token) {
      return 'too_soon';
    }
    try {
      await this.studentMailer.sendInvite(student.email, {
        brandName: area.brandName,
        logoKey: area.logoKey,
        url: area.link('convite', token),
      });
      return 'sent';
    } catch {
      await this.studentLinksRepository.consume(token);
      // No address and no link in the logs.
      this.logger.warn(`Invite of student ${student.id} could not be sent`);
      return 'failed';
    }
  }
}
