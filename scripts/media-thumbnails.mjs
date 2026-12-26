/**
 * Generates the thumbnails of the images uploaded before they existed. Needs the
 * build (`dist`). It can be run again.
 *   pnpm run media:thumbnails
 */
import { connect } from './operator.mjs';

const { createStorageDisk } = await import(
  '../dist/config/storage/storageDisk.factory.js'
);
const { ImageProcessor } = await import(
  '../dist/shared/media/imageProcessor.js'
);
const { ThumbnailsRepository } = await import(
  '../dist/modules/exercises/thumbnails/thumbnails.repository.js'
);
const { generateThumbnails } = await import(
  '../dist/modules/exercises/thumbnails/generateThumbnails.js'
);

const { db, end } = await connect();
try {
  const { done, failed } = await generateThumbnails(
    new ThumbnailsRepository(db),
    createStorageDisk((name) => process.env[name]),
    new ImageProcessor(),
    console.log,
  );
  console.log(`Thumbnails generated: ${done}. Failed: ${failed}.`);
  if (failed) process.exitCode = 1;
} finally {
  await end();
}
