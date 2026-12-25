import { resolve } from 'node:path';
import { InMemoryDisk, LocalDisk, S3Disk, type StorageDisk } from '@nestjs/storage';
import { EnviromentStage } from '@shared/interfaces/enviromentVariables.interface';

/**
 * Where uploaded files live, by environment: a folder in development, memory in
 * tests and a private bucket when deployed. The rest of the code is the same.
 */
export function createStorageDisk(read: (name: string) => unknown): StorageDisk {
  const stage = read('NODE_ENV');
  if (stage === EnviromentStage.DEVELOPMENT) {
    return new LocalDisk({ root: resolve(process.cwd(), 'uploads') });
  }
  if (stage === EnviromentStage.TEST) {
    return new InMemoryDisk();
  }
  const forcePathStyle = read('S3_FORCE_PATH_STYLE');
  return new S3Disk({
    bucket: read('S3_BUCKET') as string,
    region: read('S3_REGION') as string,
    credentials: {
      accessKeyId: read('S3_ACCESS_KEY_ID') as string,
      secretAccessKey: read('S3_SECRET_ACCESS_KEY') as string,
    },
    endpoint: (read('S3_ENDPOINT') as string) || undefined,
    forcePathStyle: forcePathStyle === true || forcePathStyle === 'true',
  });
}
