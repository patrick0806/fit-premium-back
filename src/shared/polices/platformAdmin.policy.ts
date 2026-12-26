import { Policy } from '@nestjs/authorization';
import { UserRole } from '@config/database/schema';

/** Only an account of the platform. */
@Policy()
export class PlatformAdminPolicy {
  access(user: { role?: UserRole } | null): boolean {
    return user?.role === UserRole.ADMIN;
  }
}
