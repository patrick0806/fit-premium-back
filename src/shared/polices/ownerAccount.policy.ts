import { Policy } from '@nestjs/authorization';
import { UserRole } from '@config/database/schema';

/** The account of an owner: never a platform admin nor a student. */
@Policy()
export class OwnerAccountPolicy {
  access(user: { role?: UserRole } | null): boolean {
    return user?.role === UserRole.USER;
  }
}
