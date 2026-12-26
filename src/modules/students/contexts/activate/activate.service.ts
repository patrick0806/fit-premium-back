import { Injectable } from '@nestjs/common';
import { PasswordHasher } from '@nestjs/authentication';
import {
  LegalDocument,
  StudentLinkPurpose,
  StudentStatus,
  type Student,
} from '@config/database/schema';
import { isCurrent, legalOutdated } from '@shared/legal/documents';
import { StudentLinksRepository, StudentsRepository } from '@shared/repository';
import { StudentAccessService } from '@shared/students/studentAccess.service';
import { accessUnavailable, linkInvalid } from '@shared/subscriptions/errors';
import { hasFreeSeat } from '@shared/subscriptions/seats';
import { SubscriptionAccessService } from '@shared/subscriptions/subscriptionAccess.service';

export interface Activation {
  accessCode: string;
  token: string;
  password: string;
  termsVersion: string;
  privacyVersion: string;
}

const INVITES = [
  StudentLinkPurpose.INVITE_EMAIL,
  StudentLinkPurpose.INVITE_WHATSAPP,
];

/**
 * Pending to active: a valid invite, a password and a free seat at this moment.
 * Public route, so the access policy is checked here. The acceptance of the
 * documents is recorded with the activation. A refusal for an outdated version,
 * the seat or the subscription keeps the link.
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
    { accessCode, token, password, ...versions }: Activation,
    now: Date = new Date(),
  ): Promise<Student> {
    const documents = [
      { document: LegalDocument.TERMS, version: versions.termsVersion },
      {
        document: LegalDocument.PRIVACY_POLICY,
        version: versions.privacyVersion,
      },
    ];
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
    const invited = (student: Student | null): student is Student =>
      student?.status === StudentStatus.PENDING && student.email === link.email;
    // Of another organization, the student is not found here.
    const student = await this.studentsRepository.findById(
      organization.id,
      link.studentId,
    );
    if (!invited(student)) {
      throw linkInvalid();
    }
    if (!documents.every(isCurrent)) {
      throw legalOutdated();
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
        await seats.acceptLegal(student.id, documents, now);
        return seats.activate(student.id, hash);
      },
    );
  }
}
