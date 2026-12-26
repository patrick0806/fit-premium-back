import { createHash, randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, eq, inArray, lte, ne, or } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import {
  studentLinks,
  type StudentLink,
  type StudentLinkPurpose,
} from '@config/database/schema';
import type { Transaction } from './subscriptions.repository';

export interface NewStudentLink {
  studentId: string;
  purpose: StudentLinkPurpose;
  email: string;
  createdAt: Date;
  expiresAt: Date;
}

/** The database or an open transaction, so a link can change with its student. */
export type LinkExecutor = NodePgDatabase | Transaction;

const hashOf = (token: string) =>
  createHash('sha256').update(token).digest('hex');

/**
 * Creates the link of this purpose, replacing the previous one, and returns the
 * token, which is stored only as a hash. With `replaceUpTo`, a link to the same
 * email created after that instant stays and `null` is returned: one statement,
 * so two simultaneous requests cannot both pass.
 */
export function issueLink(
  executor: LinkExecutor,
  link: NewStudentLink,
): Promise<string>;
export function issueLink(
  executor: LinkExecutor,
  link: NewStudentLink,
  replaceUpTo?: Date,
): Promise<string | null>;
export async function issueLink(
  executor: LinkExecutor,
  link: NewStudentLink,
  replaceUpTo?: Date,
): Promise<string | null> {
  const token = randomBytes(32).toString('base64url');
  const values = { ...link, id: hashOf(token) };
  const saved = await executor
    .insert(studentLinks)
    .values(values)
    .onConflictDoUpdate({
      target: [studentLinks.studentId, studentLinks.purpose],
      set: values,
      setWhere: replaceUpTo
        ? or(
            lte(studentLinks.createdAt, replaceUpTo),
            ne(studentLinks.email, link.email),
          )
        : undefined,
    })
    .returning({ id: studentLinks.id });
  return saved.length ? token : null;
}

/** `false` when the link was already used, replaced or removed. */
export async function consumeLink(
  executor: LinkExecutor,
  token: string,
): Promise<boolean> {
  const removed = await executor
    .delete(studentLinks)
    .where(eq(studentLinks.id, hashOf(token)))
    .returning({ id: studentLinks.id });
  return removed.length === 1;
}

export async function removeLinks(
  executor: LinkExecutor,
  studentId: string,
  purposes: StudentLinkPurpose[],
): Promise<void> {
  await executor
    .delete(studentLinks)
    .where(
      and(
        eq(studentLinks.studentId, studentId),
        inArray(studentLinks.purpose, purposes),
      ),
    );
}

@Injectable()
export class StudentLinksRepository {
  constructor(@InjectDrizzle() private readonly db: NodePgDatabase) {}

  issue(link: NewStudentLink): Promise<string>;
  issue(link: NewStudentLink, replaceUpTo?: Date): Promise<string | null>;
  issue(link: NewStudentLink, replaceUpTo?: Date) {
    return issueLink(this.db, link, replaceUpTo);
  }

  /** Expired links are returned too: the caller decides what they mean. */
  async findByToken(token: string): Promise<StudentLink | null> {
    const [link] = await this.db
      .select()
      .from(studentLinks)
      .where(eq(studentLinks.id, hashOf(token)));
    return link ?? null;
  }

  /** The caller restricts the ids to the organization. */
  findByStudents(studentIds: string[]): Promise<StudentLink[]> {
    return this.db
      .select()
      .from(studentLinks)
      .where(inArray(studentLinks.studentId, studentIds));
  }

  consume(token: string) {
    return consumeLink(this.db, token);
  }

  remove(studentId: string, purposes: StudentLinkPurpose[]) {
    return removeLinks(this.db, studentId, purposes);
  }
}
