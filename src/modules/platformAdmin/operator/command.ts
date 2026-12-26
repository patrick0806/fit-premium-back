import {
  AdminCommandRefused,
  type AdminOperatorService,
} from './adminOperator.service';

export const ADMIN_USAGE = `Usage:
  pnpm run admin:create <email> "<name>"   new administrator, with a temporary password
  pnpm run admin:disable <email>           refuses the account and ends its sessions
  pnpm run admin:reset <email>             new password and authenticator setup`;

const SHOWN_ONCE =
  'Temporary password, shown only now. Deliver it directly; the authenticator\nmust be set up within 24 hours at /admin:';

export async function runAdminCommand(
  [command, email, ...rest]: string[],
  service: AdminOperatorService,
  print: (line: string) => void,
): Promise<void> {
  if (command === 'create' && email && rest.length === 1) {
    const password = await service.create(email, rest[0]);
    print(`Administrator created.\n${SHOWN_ONCE}\n\n  ${password}\n`);
    return;
  }
  if (command === 'disable' && email && !rest.length) {
    await service.disable(email);
    print('Administrator disabled and sessions ended.');
    return;
  }
  if (command === 'reset' && email && !rest.length) {
    const password = await service.reset(email);
    print(`Administrator reset.\n${SHOWN_ONCE}\n\n  ${password}\n`);
    return;
  }
  throw new AdminCommandRefused(ADMIN_USAGE);
}
