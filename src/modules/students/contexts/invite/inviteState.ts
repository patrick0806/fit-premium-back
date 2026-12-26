import {
  StudentLinkPurpose,
  StudentStatus,
  type Student,
  type StudentLink,
} from '@config/database/schema';

export interface Invite {
  state: 'VALID' | 'EXPIRED' | 'NOT_SENT';
  emailCreatedAt: string | null;
  whatsappCreatedAt: string | null;
}

/**
 * Only a pending student has an invite. It is valid while the link of either
 * channel is, and a link to an email that is no longer the student's counts as
 * never sent.
 */
export function inviteOf(
  student: Student,
  links: StudentLink[],
  now: Date = new Date(),
): Invite | null {
  if (student.status !== StudentStatus.PENDING) {
    return null;
  }
  const usable = links.filter(
    (link) => link.studentId === student.id && link.email === student.email,
  );
  const email = usable.find(
    (link) => link.purpose === StudentLinkPurpose.INVITE_EMAIL,
  );
  const whatsapp = usable.find(
    (link) => link.purpose === StudentLinkPurpose.INVITE_WHATSAPP,
  );
  const channels = [email, whatsapp].filter((link) => link !== undefined);
  const valid = channels.some((link) => link.expiresAt > now);
  return {
    state: valid ? 'VALID' : channels.length ? 'EXPIRED' : 'NOT_SENT',
    emailCreatedAt: email?.createdAt.toISOString() ?? null,
    whatsappCreatedAt: whatsapp?.createdAt.toISOString() ?? null,
  };
}
