import { describe, expect, it } from 'vitest';
import { isValidSlug, suggestSlug } from '../slug';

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
