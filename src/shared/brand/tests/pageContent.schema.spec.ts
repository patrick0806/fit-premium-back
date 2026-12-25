import { describe, expect, it } from 'vitest';
import { pageContentSchema } from '../pageContent.schema';

const parse = (content: object) => pageContentSchema.safeParse(content);
const paths = (content: object) =>
  parse(content).error?.issues.map((issue) => issue.path.join('.')) ?? [];
const times = <T>(total: number, value: T) =>
  Array.from({ length: total }, () => value);
const offer = { name: 'Mensal' };
const testimonial = { name: 'Bia', text: 'Ótimo' };
const step = { title: 'Avaliar' };

describe('pageContentSchema', () => {
  it('fills everything that is absent, so old content can be read', () => {
    const content = pageContentSchema.parse({
      presentation: { headline: 'Oi' },
    });

    expect(content.presentation).toMatchObject({
      headline: 'Oi',
      description: '',
      cref: '',
    });
    expect(content.presentation.profileImageId).toBeNull();
    expect(content.methodology).toEqual({ introduction: '', steps: [] });
    expect(content.contact).toEqual({ whatsapp: '', message: '' });
    expect(content.offers).toEqual([]);
  });

  it('stores phone and CREF without mask, and keeps them on a second reading', () => {
    const once = pageContentSchema.parse({
      presentation: { cref: '094821-G/SP' },
      contact: { whatsapp: '(11) 98765-4321' },
    });

    expect(once.presentation.cref).toBe('094821GSP');
    expect(once.contact.whatsapp).toBe('11987654321');
    expect(pageContentSchema.parse(once)).toEqual(once);
  });

  it('keeps markup and line breaks as plain text', () => {
    const description = '<b>a</b>\nb';

    expect(
      pageContentSchema.parse({ presentation: { description } }).presentation
        .description,
    ).toBe(description);
  });

  it.each([
    [
      'methodology.steps',
      { methodology: { steps: times(6, step) } },
      { methodology: { steps: times(7, step) } },
    ],
    [
      'specialties',
      { specialties: times(12, 'Força') },
      { specialties: times(13, 'Força') },
    ],
    ['offers', { offers: times(6, offer) }, { offers: times(7, offer) }],
    [
      'offers.0.items',
      { offers: [{ ...offer, items: times(10, 'a') }] },
      { offers: [{ ...offer, items: times(11, 'a') }] },
    ],
    [
      'testimonials',
      { testimonials: times(12, testimonial) },
      { testimonials: times(13, testimonial) },
    ],
  ])('limits %s', (path, allowed, refused) => {
    expect(parse(allowed).success).toBe(true);
    expect(paths(refused)).toContain(path);
  });

  it.each([
    ['presentation.professionalName', 100],
    ['presentation.headline', 120],
    ['presentation.description', 2000],
    ['methodology.introduction', 1000],
    ['contact.message', 500],
  ])('limits the length of %s to %i', (path, max) => {
    const [section, field] = path.split('.');
    const content = (length: number) => ({
      [section]: { [field]: 'a'.repeat(length) },
    });

    expect(parse(content(max)).success).toBe(true);
    expect(paths(content(max + 1))).toContain(path);
  });

  it('allows one highlighted offer at most', () => {
    const highlighted = { ...offer, highlighted: true };

    expect(parse({ offers: [highlighted, offer] }).success).toBe(true);
    expect(paths({ offers: [highlighted, highlighted] })).toContain('offers');
  });

  it.each([
    [{ offers: [{ name: ' ' }] }],
    [{ offers: [{ ...offer, priceCents: -1 }] }],
    [{ offers: [{ ...offer, priceCents: 1.5 }] }],
    [{ testimonials: [{ name: 'Bia', text: '' }] }],
    [{ presentation: { headline: 'a\nb' } }],
    [{ presentation: { description: 'a\0' } }],
    [{ contact: { whatsapp: '123' } }],
    [{ presentation: { profileImageId: 'x' } }],
  ])('refuses %j', (content) => {
    expect(parse(content).success).toBe(false);
  });
});
