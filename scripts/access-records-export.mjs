/**
 * Writes access records to a new file, readable only by the user, and audits
 * the reading. Read docs/operacao/registros-de-acesso.md before using it.
 * Needs the build (`dist`). Without arguments it shows the usage.
 */
import { writeFile } from 'node:fs/promises';

import { connect } from './operator.mjs';

const { runAccessRecordsExport, ExportRefused } = await import(
  '../dist/modules/accessRecords/export/command.js'
);
const { AccessRecordsExportRepository } = await import(
  '../dist/modules/accessRecords/export/accessRecordsExport.repository.js'
);

/** `wx`: never over another file. */
const write = (path, content) =>
  writeFile(path, content, { flag: 'wx', mode: 0o600 });

const { db, end } = await connect();
try {
  await runAccessRecordsExport(
    process.argv.slice(2),
    new AccessRecordsExportRepository(db),
    write,
    console.log,
  );
} catch (error) {
  // Only the message: a failed query would carry data.
  console.error(
    error instanceof ExportRefused ? error.message : 'The export failed.',
  );
  process.exitCode = 1;
} finally {
  await end();
}
