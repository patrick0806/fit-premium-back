import { readFileSync } from 'node:fs';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { parseCatalog } from '@shared/exercises/catalog.schema';
import { foldName } from '@shared/exercises/importPlan';
import { animationFiles, fingerprintOf } from '../animationFiles';
import { parseAnimationLock, parseAnimationMap } from '../animations.schema';

const read = (name: string) =>
  JSON.parse(
    readFileSync(
      new URL(`../../../../../../catalog/${name}`, import.meta.url),
      'utf8',
    ),
  ) as unknown;

const entries = parseCatalog(read('exercises.json'));
const keys = entries.map((entry) => entry.key);
const lock = parseAnimationLock(read('animations.lock.json'));

describe('animation map', () => {
  it('has one item per exercise and uses every locked file once', () => {
    const map = parseAnimationMap(read('media.json'), keys, lock);
    const used = map.flatMap((item) => item.animation ?? []);

    expect(map).toHaveLength(entries.length);
    expect(used.sort()).toEqual(Object.keys(lock.files).sort());
  });

  it('has no two exercises with the same name', () => {
    const names = entries.map((entry) => foldName(entry.name));

    expect(new Set(names).size).toBe(names.length);
  });

  const [id] = Object.keys(lock.files);
  const item = (key: string, animation: string | null = null) => ({
    key,
    nameEn: 'Name',
    animation,
  });

  it.each([
    ['an exercise not in the catalog', [item('a'), item('b')], /b: not in/],
    ['a repeated exercise', [item('a'), item('a')], /listed twice/],
    ['an unknown animation', [item('a', 'nothing')], /unknown animation/],
    ['a missing exercise', [], /a: missing/],
    ['a path as animation', [item('a', '../secret')], /invalid/i],
  ])('refuses %s', (_, input, message) => {
    expect(() => parseAnimationMap(input, ['a'], lock)).toThrow(message);
  });

  it('refuses the same animation twice', () => {
    expect(() =>
      parseAnimationMap([item('a', id), item('b', id)], ['a', 'b'], lock),
    ).toThrow(/already used/);
  });
});

describe('animation files', () => {
  const data = Buffer.from('video');
  const expected = fingerprintOf(data);
  const source = { repository: 'owner/name', commit: 'a'.repeat(40) };
  const folder = () => mkdtemp(join(tmpdir(), 'seed-'));
  const answering = (body: string, status = 200) =>
    vi.fn<typeof fetch>(() => Promise.resolve(new Response(body, { status })));

  it('downloads once, from the fixed commit', async () => {
    const cacheDir = await folder();
    const fetcher = answering('video');
    const load = animationFiles({ lock: source, cacheDir, fetcher });

    await load('plank', expected);
    await load('plank', expected);

    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher.mock.calls[0][0]).toContain(
      `owner/name/${source.commit}/out/plank-540.mp4`,
    );
  });

  it('fetches again a cached file that differs', async () => {
    const cacheDir = await folder();
    await writeFile(join(cacheDir, 'plank-540.mp4'), 'half');
    const load = animationFiles({
      lock: source,
      cacheDir,
      fetcher: answering('video'),
    });

    await load('plank', expected);

    expect(await readFile(join(cacheDir, 'plank-540.mp4'))).toEqual(data);
  });

  it.each([
    ['another content', answering('other'), /differs/],
    ['a missing file', answering('', 404), /404/],
  ])('refuses %s', async (_, fetcher, message) => {
    const load = animationFiles({
      lock: source,
      cacheDir: await folder(),
      fetcher,
    });

    await expect(load('plank', expected)).rejects.toThrow(message);
  });

  it('reads a local folder without the network', async () => {
    const sourceDir = await folder();
    const fetcher = answering('video');
    const load = animationFiles({
      lock: source,
      cacheDir: sourceDir,
      sourceDir,
      fetcher,
    });

    await expect(load('plank', expected)).rejects.toThrow();
    expect(fetcher).not.toHaveBeenCalled();
  });
});
