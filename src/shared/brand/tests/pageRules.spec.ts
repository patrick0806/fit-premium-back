import { describe, expect, it } from 'vitest';
import { pageContentSchema } from '../pageContent.schema';
import { missingRequirements, referencedImageIds } from '../pageRules';

const complete = pageContentSchema.parse({
  presentation: { description: 'Sobre mim' },
  contact: { whatsapp: '11987654321' },
});
const page = {
  slug: 'ana',
  name: 'Ana',
  logoImageId: 'logo',
  content: complete,
};

describe('missingRequirements', () => {
  it('misses nothing on a complete page', () => {
    expect(missingRequirements(page)).toEqual([]);
  });

  it.each([
    ['slug', { slug: null }],
    ['name', { name: '' }],
    ['logo', { logoImageId: null }],
    [
      'whatsapp',
      { content: { ...complete, contact: { whatsapp: '', message: '' } } },
    ],
    [
      'description',
      { content: pageContentSchema.parse({ contact: complete.contact }) },
    ],
  ])('tells that %s is missing', (name, change) => {
    expect(missingRequirements({ ...page, ...change })).toEqual([name]);
  });
});

describe('referencedImageIds', () => {
  it('finds every place that holds an image, once each', () => {
    const [logo, profile, cover, photo] = [1, 2, 3, 4].map(
      (n) => `00000000-0000-4000-8000-00000000000${n}`,
    );
    const content = pageContentSchema.parse({
      presentation: { profileImageId: profile, coverImageId: cover },
      testimonials: [
        { name: 'a', text: 'a', photoImageId: photo },
        { name: 'b', text: 'b', photoImageId: profile },
        { name: 'c', text: 'c' },
      ],
    });

    expect(referencedImageIds(logo, content)).toEqual([
      logo,
      profile,
      cover,
      photo,
    ]);
    expect(referencedImageIds(null, pageContentSchema.parse({}))).toEqual([]);
  });
});
