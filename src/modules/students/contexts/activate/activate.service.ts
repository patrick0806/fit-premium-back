import { Injectable } from '@nestjs/common';
import { PasswordHasher } from '@nestjs/authentication';
import {
  StudentLinkPurpose,
  StudentStatus,
  type Student,
} from '@config/database/schema';
import { StudentLinksRepository, StudentsRepository } from '@shared/repository';
import { StudentAccessService } from '@shared/students/studentAccess.service';
import { accessUnavailable, linkInvalid } from '@shared/subscriptions/errors';
import { hasFreeSeat } from '@shared/subscriptions/seats';
import { SubscriptionAccessService } from '@shared/subscriptions/subscriptionAccess.service';

export interface Activation {
  accessCode: string;
  token: string;
  password: string;
}

const INVITES = [
  StudentLinkPurpose.INVITE_EMAIL,
  StudentLinkPurpose.INVITE_WHATSAPP,
];

/**
 * Pending to active: a valid invite, a password and a free seat at this moment.
 * Public route, so the access policy is checked here. A refusal for the seat or
 * the subscription keeps the link.
 */
@Injectable()
export class ActivateStudentService {
  constructor(
    private readonly studentAccess: StudentAccessService,
    private readonly studentLinksRepository: StudentLinksRepository,
    private readonly studentsRepository: StudentsRepository,
    private readonly passwordHasher: PasswordHasher,
    private readonly access: SubscriptionAccessService,
  ) {}

  async execute(
    { accessCode, token, password }: Activation,
    now: Date = new Date(),
  ): Promise<Student> {
    const organization = await this.studentAccess.find(accessCode);
    const link = await this.studentLinksRepository.findByToken(token);
    if (
      !organization ||
      !link ||
      !INVITES.includes(link.purpose) ||
      link.expiresAt <= now
    ) {
      throw linkInvalid();
    }
    const invited = (student: Student | null) =>
      student?.status === StudentStatus.PENDING && student.email === link.email;
    // Of another organization, the student is not found here.
    const student = await this.studentsRepository.findById(
      organization.id,
      link.studentId,
    );
    if (!invited(student)) {
      throw linkInvalid();
    }
    // Hashed before the lock, which every seat of the organization waits for.
    const hash = await this.passwordHasher.hash(password);
    return this.studentsRepository.withSeatLock(
      organization.id,
      async (seats) => {
        if (!invited(await seats.findStudent(student.id))) {
          throw linkInvalid();
        }
        if (
          this.access.isBlocked(seats.subscription, now) ||
          !hasFreeSeat(seats.subscription.plan, seats.activeStudents)
        ) {
          throw accessUnavailable();
        }
        if (!(await seats.consumeLink(token))) {
          throw linkInvalid();
        }
        await seats.removeInvites(student.id);
        return seats.activate(student.id, hash);
      },
    );
  }
}
