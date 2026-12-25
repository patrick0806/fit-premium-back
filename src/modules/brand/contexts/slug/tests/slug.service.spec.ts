import { describe, expect, it } from 'vitest';
import { setSlugSchema } from '../slug.schema';
import { SetSlugService } from '../slug.service';
import { fakeBrand } from '../../tests/fakeBrand';

const run = (
  slug: string,
  options: Parameters<typeof fakeBrand>[0] = {},
  failure?: unknown,
) => {
  const fake = fakeBrand(options);
  if (failure) fake.locked.savePage.mockRejectedValue(failure);
  return {
    fake,
    result: new SetSlugService(fake.repository).execute('org', slug),
  };
};

describe('SetSlugService', () => {
  it('sets a free address', async () => {
    const { fake, result } = run('ana-souza');

    await expect(result).resolves.toMatchObject({ slug: 'ana-souza' });
    expect(fake.locked.savePage).toHaveBeenCalledWith({ slug: 'ana-souza' });
  });

  it('writes nothing when the organization already has it', async () => {
    const { fake, result } = run('ana', { page: { slug: 'ana' } });

    await expect(result).resolves.toMatchObject({ slug: 'ana' });
    expect(fake.locked.savePage).not.toHaveBeenCalled();
  });

  it('answers that the address is taken on a unique violation', async () => {
    const { result } = run('ana', {}, { cause: { code: '23505' } });

    await expect(result).rejects.toMatchObject({
      status: 409,
      errorCode: 'slug_taken',
    });
  });

  it('passes other failures on', async () => {
    await expect(run('ana', {}, new Error('down')).result).rejects.toThrow(
      'down',
    );
  });

  it('does not find a missing organization', async () => {
    await expect(run('ana', { found: false }).result).rejects.toMatchObject({
      status: 404,
    });
  });

  it.each(['Ana Souza', '-ana', 'ab', 'premiumfit'])(
    'is never given %s',
    (slug) => {
      expect(setSlugSchema.safeParse({ slug }).success).toBe(false);
    },
  );
});
