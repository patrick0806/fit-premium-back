import { z } from 'zod';

/** The id of an animation also names its file: nothing outside the folder. */
const animationId = z
  .string()
  .max(80)
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/);

const mapSchema = z.array(
  z.strictObject({
    key: z.string().min(1).max(80),
    nameEn: z.string().min(1).max(120),
    animation: animationId.nullable(),
  }),
);
export type AnimationMap = z.infer<typeof mapSchema>;

const lockSchema = z.strictObject({
  repository: z.string().regex(/^[\w-]+\/[\w-]+$/),
  commit: z.string().regex(/^[0-9a-f]{40}$/),
  files: z.record(
    animationId,
    z.strictObject({
      size: z.number().int().positive(),
      sha256: z.string().regex(/^[0-9a-f]{64}$/),
    }),
  ),
});
export type AnimationLock = z.infer<typeof lockSchema>;

export const parseAnimationLock = (input: unknown): AnimationLock =>
  lockSchema.parse(input);

/** One item for each exercise of the catalog, and no animation twice. */
export function parseAnimationMap(
  input: unknown,
  keys: string[],
  lock: AnimationLock,
): AnimationMap {
  const map = mapSchema.parse(input);
  const known = new Set(keys);
  const listed = new Set<string>();
  const used = new Set<string>();
  const problems: string[] = [];

  for (const { key, animation } of map) {
    if (!known.has(key)) problems.push(`${key}: not in the catalog`);
    if (listed.has(key)) problems.push(`${key}: listed twice`);
    listed.add(key);
    if (!animation) continue;
    if (!Object.hasOwn(lock.files, animation)) {
      problems.push(`${key}: unknown animation "${animation}"`);
    }
    if (used.has(animation)) {
      problems.push(`${key}: animation "${animation}" already used`);
    }
    used.add(animation);
  }
  for (const key of keys) {
    if (!listed.has(key)) problems.push(`${key}: missing from the map`);
  }
  if (problems.length) {
    throw new Error(`Invalid animation map:\n${problems.join('\n')}`);
  }
  return map;
}
