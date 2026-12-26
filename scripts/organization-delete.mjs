/**
 * Permanently erases an organization. Needs the build (`dist`). Without options
 * it only shows what would be erased.
 *   pnpm run organization:delete <id> [--confirm "<name>" | --files-only]
 */
import { connect } from './operator.mjs';

const { createStorageDisk } = await import(
  '../dist/config/storage/storageDisk.factory.js'
);
const { OrganizationDeletionRepository } = await import(
  '../dist/modules/organizations/deletion/organizationDeletion.repository.js'
);
const { OrganizationDeletionService, DeletionRefused } = await import(
  '../dist/modules/organizations/deletion/organizationDeletion.service.js'
);
const { runOrganizationDeletion } = await import(
  '../dist/modules/organizations/deletion/command.js'
);

const { db, end } = await connect();
try {
  const service = new OrganizationDeletionService(
    new OrganizationDeletionRepository(db),
    createStorageDisk((name) => process.env[name]),
  );
  await runOrganizationDeletion(process.argv.slice(2), service, console.log);
} catch (error) {
  // A refusal is a message; anything else keeps its stack.
  console.error(error instanceof DeletionRefused ? error.message : error);
  process.exitCode = 1;
} finally {
  await end();
}
