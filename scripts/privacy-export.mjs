/**
 * Writes the personal data of a student or of an organization to a new file,
 * readable only by the user. Read only. Needs the build (`dist`).
 *   pnpm run privacy:export (--student <id> | --organization <id>) --out <file>
 */
import { writeFile } from 'node:fs/promises';

import { connect } from './operator.mjs';

const { runPrivacyExport, ExportRefused } = await import(
  '../dist/modules/organizations/privacy/command.js'
);

/** `wx`: never over another file. */
const write = (path, content) =>
  writeFile(path, content, { flag: 'wx', mode: 0o600 });

const { db, end } = await connect();
try {
  await runPrivacyExport(process.argv.slice(2), db, write, console.log);
} catch (error) {
  // Only the message: a failed query would carry data.
  console.error(
    error instanceof ExportRefused ? error.message : 'The export failed.',
  );
  process.exitCode = 1;
} finally {
  await end();
}
