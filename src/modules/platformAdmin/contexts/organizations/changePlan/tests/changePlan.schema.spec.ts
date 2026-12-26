import { describe, expect, it } from 'vitest';
import { changePlanSchema } from '../changePlan.schema';

const accepts = (body: object) => changePlanSchema.safeParse(body).success;

describe('changePlanSchema', () => {
  it.each([
    [{ plan: 'STANDARD', reason: 'Pedido' }, true],
    [{ plan: 'BUSINESS', studentLimit: 80, priceCents: null, reason: 'Pedido' }, true],
    [{ plan: 'BUSINESS', reason: 'Pedido' }, false],
    [{ plan: 'BASIC', studentLimit: 80, reason: 'Pedido' }, false],
    [{ plan: 'BASIC', priceCents: 10, reason: 'Pedido' }, false],
    [{ plan: 'BASIC' }, false],
    [{ plan: 'BASIC', reason: '  a ' }, false],
  ])('%o is %s', (body, valid) => {
    expect(accepts(body)).toBe(valid);
  });
});
