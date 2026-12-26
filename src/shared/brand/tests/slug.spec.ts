import { describe, expect, it } from 'vitest';
import {
  firstFreeSlug,
  isValidSlug,
  slugBase,
  suggestSlug,
  withSlugSuffix,
} from '../slug';

describe('slug', () => {
  it.each(['ana', 'ana-souza', 'a1-b2', 'a'.repeat(50)])(
    'accepts %s',
    (slug) => {
      expect(isValidSlug(slug)).toBe(true);
    },
  );

  it.each([
    'ab',
    'a'.repeat(51),
    'Ana Souza',
    'Ana',
    '-ana',
    'ana-',
    'a--b',
    'ána',
    'premium-fit',
    'admin',
    'suporte',
  ])('refuses %s', (slug) => {
    expect(isValidSlug(slug)).toBe(false);
  });

  it.each([
    ['Ana Souza Personal', 'ana-souza-personal'],
    ['João Força!', 'joao-forca'],
    ['Jo', 'jo-consultoria'],
    ['Admin', 'admin-consultoria'],
    ['💪', ''],
  ])('suggests from %s', (name, expected) => {
    expect(suggestSlug(name)).toBe(expected);
  });
});

describe('address of a new organization', () => {
  it.each([
    ['Estúdio Ana Souza', 'estudio-ana-souza'],
    ['Admin', 'admin-consultoria'],
    ['!!! ★', 'personal'],
    ['', 'personal'],
  ])('starts "%s" from %s', (name, base) => {
    expect(slugBase(name)).toBe(base);
    expect(isValidSlug(slugBase(name))).toBe(true);
  });

  it('takes the lowest free suffix of a repeated name', () => {
    expect(firstFreeSlug('ana', new Set())).toBe('ana');
    expect(firstFreeSlug('ana', new Set(['ana']))).toBe('ana-2');
    expect(firstFreeSlug('ana', new Set(['ana', 'ana-2', 'ana-4']))).toBe(
      'ana-3',
    );
  });

  it('cuts the base so that the suffix fits in 50 characters', () => {
    const slug = withSlugSuffix(`${'a'.repeat(47)}-bc`, '2');

    expect(slug).toBe(`${'a'.repeat(47)}-2`);
    expect(isValidSlug(slug)).toBe(true);
    expect(withSlugSuffix('b'.repeat(50), '2')).toHaveLength(50);
  });
});
