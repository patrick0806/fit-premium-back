import { describe, expect, it } from 'vitest';
import { loginSchema } from '../login.schema';

describe('loginSchema', () => {
  it.each([
    [' Ana@Example.COM ', 'ana@example.com'],
    ['11987654321', '11987654321'],
    ['(11) 98765-4321', '11987654321'],
    ['+55 11 98765-4321', '11987654321'],
    ['(21) 3456-7890', '2134567890'],
  ])('reads %s as %s', (value, login) => {
    expect(loginSchema.parse(value)).toBe(login);
  });

  it.each(['', 'ana', 'ana@', '98765-4321', '00987654321'])(
    'refuses %s',
    (value) => {
      expect(loginSchema.safeParse(value).success).toBe(false);
    },
  );
});
