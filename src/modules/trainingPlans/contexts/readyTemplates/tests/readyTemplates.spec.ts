import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { templateSchema } from '@shared/training/content.schema';
import { READY_TEMPLATES } from '../readyTemplates';
import { ReadyTemplatesService } from '../readyTemplates.service';

const catalog: { key: string }[] = JSON.parse(
  readFileSync('catalog/exercises.json', 'utf8'),
);
const keys = new Set(catalog.map((exercise) => exercise.key));

describe('ready templates', () => {
  it.each(READY_TEMPLATES)('$key uses each catalog exercise once', (ready) => {
    for (const workout of ready.workouts) {
      const used = workout.exercises.map((exercise) => exercise.key);
      expect(used.filter((key) => !keys.has(key))).toEqual([]);
      expect(new Set(used).size).toBe(used.length);
    }
  });

  it('copies into a template the editor accepts', async () => {
    const writer = {
      catalogExercises: vi.fn(async (wanted: string[]) =>
        wanted.map((key, index) => ({
          id: `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`,
          catalogKey: key,
        })),
      ),
      libraryExercises: vi.fn(async (ids: string[]) =>
        ids.map((id) => ({ id, name: 'x', mediaId: null })),
      ),
      holdMedia: vi.fn().mockResolvedValue(true),
      insert: vi.fn().mockResolvedValue('new'),
    };
    const service = new ReadyTemplatesService({
      transaction: (_: string, work: (w: unknown) => unknown) => work(writer),
    } as never);

    for (const ready of READY_TEMPLATES) {
      await expect(service.copy('org', ready.key)).resolves.toEqual({
        id: 'new',
      });
      const [student, rows] = writer.insert.mock.lastCall!;
      expect(student).toBeNull();
      const sent = {
        name: rows.name,
        workouts: rows.workouts.map(
          (workout: { name: string; exercises: object[] }) => ({
            name: workout.name,
            exercises: workout.exercises.map((e) => ({ ...e, id: undefined })),
          }),
        ),
      };
      expect(templateSchema.safeParse(sent).success).toBe(true);
    }
  });

  it('answers not found for an unknown one', async () => {
    const service = new ReadyTemplatesService({} as never);

    await expect(service.copy('org', 'nope')).rejects.toMatchObject({
      status: 404,
    });
  });
});
