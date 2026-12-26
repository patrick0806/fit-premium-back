import { noPreviews } from '@shared/exercises/tests/fakeSigner';
import { describe, expect, it } from 'vitest';
import { exercise, fakeExercises } from '../../tests/fakeExercises';
import { ListExercisesService } from '../list.service';

describe('ListExercisesService', () => {
  it('tells the origin and whether there is a file or link', async () => {
    const { mocks, repository } = fakeExercises();
    mocks.list.mockResolvedValue({
      total: 41,
      rows: [
        exercise({ id: 'a', organizationId: null }),
        exercise({ id: 'b', mediaId: 'm' }),
        exercise({ id: 'c', videoUrl: 'https://x.test/v' }),
      ],
    });
    const service = new ListExercisesService(repository, noPreviews);

    const result = await service.execute('org', {
      search: '',
      page: 2,
      pageSize: 20,
    });

    expect(mocks.list).toHaveBeenCalledWith('org', {
      search: undefined,
      page: 2,
      pageSize: 20,
    });
    expect(result).toMatchObject({ totalElements: 41, totalPages: 3 });
    expect(result.content.map((e) => [e.id, e.scope, e.hasMedia])).toEqual([
      ['a', 'GLOBAL', false],
      ['b', 'OWN', true],
      ['c', 'OWN', true],
    ]);
    expect(Object.keys(result.content[0])).not.toContain('instructions');
  });
});
