import { Policy } from '@nestjs/authorization';

type User = { kind?: string; anamnesisOnly?: boolean } | null;

/** Only a signed-in student, never an account of the platform. */
@Policy()
export class StudentPolicy {
  access(user: User): boolean {
    return this.account(user) && !user?.anamnesisOnly;
  }

  /** Also open to who only has the anamnesis. */
  account(user: User): boolean {
    return user?.kind === 'student';
  }
}
