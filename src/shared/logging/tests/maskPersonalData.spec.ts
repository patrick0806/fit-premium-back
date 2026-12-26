import { describe, expect, it } from 'vitest';

import { maskPersonalData, maskText } from '../maskPersonalData';

describe('maskText', () => {
  it.each([
    ['maria.souza@example.com', 'm***@example.com'],
    ['joão@exemplo.com.br', 'j***@exemplo.com.br'],
    ['busca=ana%40example.com', 'busca=a***%40example.com'],
    ['11987654321', '*********21'],
    ['+5511987654321', '***********21'],
    ['(11) 98765-4321', '*********21'],
    ['11 3456-7890', '********90'],
    ['123.456.789-09', '*********09'],
    ['12.345.678/0001-95', '************95'],
    ['12ABC34501DE35', '************35'],
    ['12.ABC.345/01DE-35', '************35'],
    ['12345678000195', '************95'],
  ])('masks %s', (input, expected) => {
    expect(maskText(`valor: ${input}.`)).toBe(`valor: ${expected}.`);
  });

  it('removes credentials written inside a text', () => {
    const out = maskText(
      'Bearer abc.def /x?token=s3cr3t&page=2 eyJhbGciOi.eyJzdWIi.c2ln',
    );
    expect(out).toBe('Bearer [removido] /x?token=[removido]&page=2 [removido]');
  });

  it.each([
    '3f2b8c1e-9a4d-4e21-8b7a-123456789012',
    '00000000-0000-4000-8000-000000000000',
    '2026-12-25T23:59:59.123Z',
    '/api/v1/organization/students/:id/notes',
    'at run (/app/node_modules/.pnpm/@nestjs+core@12.0.0/index.js:1204:15)',
    'status 404 em 1523 ms',
  ])('leaves %s as it is', (text) => {
    expect(maskText(text)).toBe(text);
  });
});

describe('maskPersonalData', () => {
  it('walks nested content without changing what was given', () => {
    const given = {
      details: [{ email: 'lia@example.com', phoneNumber: 11987654321 }],
      cnpj: '12ABC34501DE35',
      password: 'segredo',
      refreshToken: { value: 'x' },
      statusCode: 404,
      ok: true,
    };
    expect(maskPersonalData(given)).toEqual({
      details: [{ email: 'l***@example.com', phoneNumber: '*********21' }],
      cnpj: '************35',
      password: '[removido]',
      refreshToken: '[removido]',
      statusCode: 404,
      ok: true,
    });
    expect(given.details[0].email).toBe('lia@example.com');
  });

  it('masks the message and the stack of an error', () => {
    const out = maskPersonalData(new Error('falhou para lia@example.com'));
    expect(JSON.stringify(out)).not.toContain('lia@');
    expect(out).toMatchObject({ name: 'Error' });
  });

  it('omits what refers to itself, and keeps a repeated value', () => {
    const shared = { id: 1 };
    const loop: Record<string, unknown> = { a: shared, b: shared };
    loop.self = loop;
    expect(maskPersonalData(loop)).toEqual({
      a: { id: 1 },
      b: { id: 1 },
      self: '[omitido]',
    });
  });

  it('omits content that cannot be read', () => {
    const broken = {
      get value(): string {
        throw new Error('no');
      },
    };
    expect(maskPersonalData(broken)).toBe('[omitido]');
  });
});
