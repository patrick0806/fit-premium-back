import { describe, expect, it } from 'vitest';
import { toSearchName } from './searchName';

describe('toSearchName', () => {
  it('drops accents and case', () => {
    expect(toSearchName('JOÃO Antônio')).toBe('joao antonio');
  });

  it('fits the column with any name of the accepted size', () => {
    // Decomposes into three characters each and recomposes into one.
    expect(toSearchName('한'.repeat(120))).toBe('한'.repeat(120));
    // Never recomposes: three characters each.
    expect(toSearchName('\uFB2C'.repeat(120))).toHaveLength(240);
  });
});
