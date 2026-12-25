import { Policy } from '@nestjs/authorization';
import { UserRole } from '@config/database/schema';

interface AuthenticatedUser {
  role: UserRole;
  organizationId: string | null;
}

/** Private data of an organization: only its owner, never a platform admin. */
@Policy()
export class OrganizationPolicy {
  access(user: AuthenticatedUser | null): boolean {
    return user?.role === UserRole.USER && Boolean(user.organizationId);
  }
}
