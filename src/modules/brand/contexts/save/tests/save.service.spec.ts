import { describe, expect, it } from 'vitest';
import { SaveBrandService } from '../save.service';
import { saveBrandSchema } from '../save.schema';
import { content, fakeBrand, LOGO } from '../../tests/fakeBrand';

const input = (
  overrides: { logoImageId?: string | null; content?: object } = {},
) =>
  saveBrandSchema.parse({
    brand: {
      name: 'Ana Forte',
      logoImageId: overrides.logoImageId ?? LOGO,
      primaryColor: '#7a7a7a',
      secondaryColor: '#000000',
    },
    template: 'BOLD',
    content: overrides.content ?? content,
  });

const run = (options: Parameters<typeof fakeBrand>[0], body = input()) => {
  const fake = fakeBrand(options);
  return {
    fake,
    result: new SaveBrandService(fake.repository).execute('org', body),
  };
};

describe('SaveBrandService', () => {
  it('saves brand, template and content on the first write', async () => {
    const { fake, result } = run({});

    await expect(result).resolves.toMatchObject({
      brand: { name: 'Ana Forte', primaryColor: '#7A7A7A' },
      template: 'BOLD',
      published: false,
    });
    expect(fake.locked.saveBrand).toHaveBeenCalledWith(
      expect.objectContaining({ logoImageId: LOGO }),
    );
    expect(fake.locked.savePage).toHaveBeenCalledWith(
      expect.objectContaining({ template: 'BOLD' }),
    );
  });

  it('refuses an image of another organization as a missing one', async () => {
    const { fake, result } = run({ images: [] });

    await expect(result).rejects.toMatchObject({
      status: 400,
      errorCode: 'image_not_found',
    });
    expect(fake.locked.saveBrand).not.toHaveBeenCalled();
  });

  it('refuses to drop a required field while published', async () => {
    const { fake, result } = run(
      { page: { slug: 'ana', publishedAt: new Date() } },
      input({ content: { contact: content.contact } }),
    );

    await expect(result).rejects.toMatchObject({
      status: 409,
      errorCode: 'page_requirements_missing',
    });
    expect(fake.locked.savePage).not.toHaveBeenCalled();
  });

  it('accepts an incomplete page that is not published', async () => {
    const { result } = run({}, input({ content: {} }));

    await expect(result).resolves.toMatchObject({ published: false });
  });

  it('saves a brand without logo while the page is off the air', async () => {
    const body = input();
    body.brand.logoImageId = null;
    const { fake, result } = run({}, body);

    await expect(result).resolves.toMatchObject({ brand: { logoImageId: null } });
    expect(fake.locked.saveBrand).toHaveBeenCalledWith(
      expect.objectContaining({ logoImageId: null }),
    );
  });

  it('does not find a missing organization', async () => {
    await expect(run({ found: false }).result).rejects.toMatchObject({
      status: 404,
    });
  });
});
