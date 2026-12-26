/**
 * Administrator accounts of the platform. Needs the build (`dist`).
 *   pnpm run admin:create <email> "<name>"
 *   pnpm run admin:disable <email>
 *   pnpm run admin:reset <email>
 */
import { PasswordHasher } from '@nestjs/authentication';
import { connect } from './operator.mjs';

const { AdminOperatorRepository } = await import(
  '../dist/modules/platformAdmin/operator/adminOperator.repository.js'
);
const { AdminOperatorService, AdminCommandRefused } = await import(
  '../dist/modules/platformAdmin/operator/adminOperator.service.js'
);
const { runAdminCommand } = await import(
  '../dist/modules/platformAdmin/operator/command.js'
);

const { db, end } = await connect();
try {
  const service = new AdminOperatorService(
    new AdminOperatorRepository(db),
    new PasswordHasher(),
  );
  await runAdminCommand(process.argv.slice(2), service, console.log);
} catch (error) {
  // A refusal is a message; anything else keeps its stack.
  console.error(error instanceof AdminCommandRefused ? error.message : error);
  process.exitCode = 1;
} finally {
  await end();
}
