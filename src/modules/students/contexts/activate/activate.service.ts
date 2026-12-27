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
import {
  accessUnavailable,
  contactRequired,
  linkInvalid,
  studentEmailTaken,
  studentPhoneTaken,
} from '@shared/students/errors';
import { hasFreeSeat } from '@shared/subscriptions/seats';
import { SubscriptionAccessService } from '@shared/subscriptions/subscriptionAccess.service';
import { normalizeEmail } from '@shared/validation/email.schema';

export interface Activation {
  slug: string;
  token: string;
  password: string;
  termsVersion: string;
  privacyVersion: string;
  /** Required by an anamnesis invite, which confirms them. */
  email?: string;
  phoneNumber?: string;
}

const INVITES = [
  StudentLinkPurpose.INVITE_EMAIL,
  StudentLinkPurpose.INVITE_WHATSAPP,
  StudentLinkPurpose.ANAMNESIS_INVITE,
];

/**
 * Pending to active: a valid invite, a password and a free seat at this moment.
 * An anamnesis invite needs no seat and leads to `ANAMNESIS_ONLY`.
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
    { slug, token, password, email, phoneNumber, ...versions }: Activation,
    now: Date = new Date(),
  ): Promise<Student> {
    const documents = [
      { document: LegalDocument.TERMS, version: versions.termsVersion },
      {
        document: LegalDocument.PRIVACY_POLICY,
        version: versions.privacyVersion,
      },
    ];
    const organization = await this.studentAccess.find(slug);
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
    const anamnesis = link.purpose === StudentLinkPurpose.ANAMNESIS_INVITE;
    const contact =
      anamnesis && email && phoneNumber
        ? { email: normalizeEmail(email), phoneNumber }
        : null;
    if (anamnesis && !contact) {
      throw contactRequired();
    }
    // Hashed before the lock, which every seat of the organization waits for.
    const hash = await this.passwordHasher.hash(password);
    return this.studentsRepository.withSeatLock(
      organization.id,
      async (seats) => {
        if (!invited(await seats.findStudent(student.id))) {
          throw linkInvalid();
        }
        const free = hasFreeSeat(seats.studentLimit, seats.activeStudents);
        if (
          this.access.isBlocked(seats.subscription) ||
          (!anamnesis && !free)
        ) {
          throw accessUnavailable();
        }
        if (contact) {
          const saved = await seats.saveContact(student.id, contact);
          if (saved === 'email') throw studentEmailTaken();
          if (saved === 'phone') throw studentPhoneTaken();
        }
        if (!(await seats.consumeLink(token))) {
          throw linkInvalid();
        }
        await seats.removeInvites(student.id);
        await seats.acceptLegal(student.id, documents, now);
        // With a plan already waiting, the anamnesis leads straight to it.
        if (anamnesis && !(free && (await seats.hasPlan(student.id)))) {
          return seats.holdForAnamnesis(student.id, hash);
        }
        return seats.activate(student.id, hash);
      },
    );
  }
}
