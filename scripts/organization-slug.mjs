/**
 * Changes the public address of an organization. Needs the build (`dist`).
 * Without `--confirm` it only shows the impact.
 *   pnpm run organization:slug <id> <new-address> [--confirm <current-address>]
 */
import { connect } from './operator.mjs';

const { OrganizationAddressRepository } = await import(
  '../dist/modules/organizations/address/addressChange.repository.js'
);
const { OrganizationAddressService, AddressChangeRefused } = await import(
  '../dist/modules/organizations/address/addressChange.service.js'
);
const { runAddressChange } = await import(
  '../dist/modules/organizations/address/command.js'
);
const { PlatformAuditRepository } = await import(
  '../dist/shared/repository/platformAudit.repository.js'
);

if (!process.env.APP_URL) throw new Error('APP_URL must be configured.');
const { db, end } = await connect();
try {
  const service = new OrganizationAddressService(
    new OrganizationAddressRepository(db, new PlatformAuditRepository(db)),
    process.env.APP_URL,
  );
  await runAddressChange(process.argv.slice(2), service, console.log);
} catch (error) {
  // A refusal is a message; anything else keeps its stack.
  console.error(error instanceof AddressChangeRefused ? error.message : error);
  process.exitCode = 1;
} finally {
  await end();
}
