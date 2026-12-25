/** Subject of the tokens of a student, never the id of an owner account. */
const PREFIX = 'student:';

export const studentSubject = (studentId: string) => `${PREFIX}${studentId}`;

/** `null` when the subject is not a student: it is an owner's, or nothing. */
export const studentIdOf = (subject: string | undefined): string | null =>
  subject?.startsWith(PREFIX) ? subject.slice(PREFIX.length) : null;
