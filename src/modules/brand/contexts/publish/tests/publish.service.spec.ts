import { describe, expect, it } from 'vitest';
import { PublishPageService } from '../publish.service';
import { content, fakeBrand, LOGO } from '../../tests/fakeBrand';

const NOW = new Date('2027-01-01T00:00:00Z');
const complete = {
  brand: { logoImageId: LOGO },
  page: { slug: 'ana', content },
};
const run = (published: boolean, options: Parameters<typeof fakeBrand>[0]) => {
  const fake = fakeBrand(options);
  const service = new PublishPageService(fake.repository);
  return { fake, result: service.execute('org', published, NOW) };
};

describe('PublishPageService', () => {
  it('publishes a complete page', async () => {
    const { fake, result } = run(true, complete);

    await expect(result).resolves.toMatchObject({
      published: true,
      missing: [],
    });
    expect(fake.locked.savePage).toHaveBeenCalledWith({ publishedAt: NOW });
  });

  it('tells everything that is missing', async () => {
    const { fake, result } = run(true, { page: { slug: 'ana' } });

    await expect(result).rejects.toMatchObject({
      errorCode: 'page_requirements_missing',
      response: {
        details: [
          {
            additionalProperties: [
              { name: 'logo' },
              { name: 'whatsapp' },
              { name: 'description' },
            ],
          },
        ],
      },
    });
    expect(fake.locked.savePage).not.toHaveBeenCalled();
  });

  it.each([
    [true, { ...complete, page: { ...complete.page, publishedAt: NOW } }],
    [false, complete],
  ])(
    'changes nothing when repeating published=%s',
    async (published, options) => {
      const { fake, result } = run(published, options);

      await expect(result).resolves.toMatchObject({ published });
      expect(fake.locked.savePage).not.toHaveBeenCalled();
    },
  );

  it('takes the page off the air, keeping the address', async () => {
    const { fake, result } = run(false, {
      ...complete,
      page: { ...complete.page, publishedAt: NOW },
    });

    await expect(result).resolves.toMatchObject({
      published: false,
      slug: 'ana',
    });
    expect(fake.locked.savePage).toHaveBeenCalledWith({ publishedAt: null });
  });

  it('does not find a missing organization', async () => {
    await expect(run(true, { found: false }).result).rejects.toMatchObject({
      status: 404,
    });
  });
});
