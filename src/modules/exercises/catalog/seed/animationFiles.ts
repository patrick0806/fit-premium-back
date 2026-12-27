import { createHash } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { AnimationLock } from './animations.schema';

export const MAX_ANIMATION_BYTES = 5 * 1024 * 1024;
const TIMEOUT_MS = 30_000;

export interface AnimationFilesOptions {
  lock: Pick<AnimationLock, 'repository' | 'commit'>;
  cacheDir: string;
  /** A folder with the repository already extracted: no network is used. */
  sourceDir?: string;
  fetcher?: typeof fetch;
}

export const fingerprintOf = (data: Buffer) => ({
  size: data.length,
  sha256: createHash('sha256').update(data).digest('hex'),
});

/** The 540 px video of an animation, kept in the cache once downloaded. */
export function animationFiles({
  lock,
  cacheDir,
  sourceDir,
  fetcher = fetch,
}: AnimationFilesOptions) {
  async function download(name: string): Promise<Buffer> {
    const url = `https://raw.githubusercontent.com/${lock.repository}/${lock.commit}/out/${name}`;
    const response = await fetcher(url, {
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) throw new Error(`Download failed: ${response.status}`);
    const data = Buffer.from(await response.arrayBuffer());
    if (data.length > MAX_ANIMATION_BYTES) throw new Error('File too large');
    return data;
  }

  /**
   * `expected` refuses what differs from the lock; a cached file that differs
   * is fetched again.
   */
  return async function load(
    id: string,
    expected?: AnimationLock['files'][string],
  ): Promise<Buffer> {
    const name = `${id}-540.mp4`;
    const matches = (data: Buffer) =>
      !expected || fingerprintOf(data).sha256 === expected.sha256;

    if (sourceDir) {
      const data = await readFile(join(sourceDir, 'out', name));
      if (!matches(data)) throw new Error('Content differs from the lock');
      return data;
    }
    const cached = join(cacheDir, name);
    const previous = await readFile(cached).catch(() => undefined);
    if (previous && matches(previous)) return previous;

    const data = await download(name);
    if (!matches(data)) throw new Error('Content differs from the lock');
    await mkdir(cacheDir, { recursive: true });
    // Whole or nothing: an interrupted run leaves no half file under the name.
    await writeFile(`${cached}.part`, data);
    await rename(`${cached}.part`, cached);
    return data;
  };
}
