import { Policy } from '@nestjs/authorization';

/** Only a signed-in student, never an account of the platform. */
@Policy()
export class StudentPolicy {
  access(user: { kind?: string } | null): boolean {
    return user?.kind === 'student';
  }
}
