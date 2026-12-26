import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ExerciseCategory, MuscleGroup } from '@config/database/schema';
import { parseCatalog } from '@shared/exercises/catalog.schema';

const file = JSON.parse(
  readFileSync(
    new URL('../../../../../catalog/exercises.json', import.meta.url),
    'utf8',
  ),
);
const valid = {
  key: 'agachamento',
  name: 'Agachamento',
  muscleGroup: 'QUADRICEPS',
  category: 'FREE_WEIGHT',
};

describe('catalog file', () => {
  it('passes the schema, with unique keys and no media', () => {
    const entries = parseCatalog(file);

    expect(entries.length).toBeGreaterThanOrEqual(75);
    expect(new Set(entries.map((e) => e.key)).size).toBe(entries.length);
    expect(entries.filter((e) => e.videoUrl)).toEqual([]);
  });

  it('covers every muscle group and category', () => {
    const entries = parseCatalog(file);

    expect(new Set(entries.map((e) => e.muscleGroup))).toEqual(
      new Set(Object.values(MuscleGroup)),
    );
    expect(new Set(entries.map((e) => e.category))).toEqual(
      new Set(Object.values(ExerciseCategory)),
    );
  });

  it.each([
    ['an empty file', [], /empty/],
    ['a repeated key', [valid, valid], /item 2 \(agachamento\).*Repeated/],
    ['an unknown group', [{ ...valid, muscleGroup: 'LEGS' }], /muscleGroup/],
    ['a missing name', [{ ...valid, name: undefined }], /name/],
    ['an unsafe link', [{ ...valid, videoUrl: 'http://x.test' }], /videoUrl/],
    ['an unknown field', [{ ...valid, media: 'x' }], /Invalid catalog/],
  ])('refuses %s', (_, input, message) => {
    expect(() => parseCatalog(input)).toThrow(message);
  });
});
