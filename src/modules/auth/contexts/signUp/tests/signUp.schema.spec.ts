import { describe, expect, it } from 'vitest';
import { signUpSchema } from '../signUp.schema';

const input = {
  name: 'Ana Souza',
  organizationName: 'Ana Souza Personal',
  email: 'ana@example.com',
  password: 'senha-forte-123',
  termsAccepted: true,
  termsVersion: '2026-12-24',
  privacyAcknowledged: true,
  privacyVersion: '2026-12-24',
};
const accepts = (extra: object) =>
  signUpSchema.safeParse({ ...input, ...extra }).success;

describe('signUpSchema', () => {
  it('asks only for the person, the organization and the credentials', () => {
    expect(signUpSchema.parse(input)).toEqual(input);
    expect(accepts({ organizationName: undefined })).toBe(false);
  });

  it('stores phone, CREF and CNPJ in one format', () => {
    expect(
      signUpSchema.parse({
        ...input,
        phoneNumber: '+55 (11) 98765-4321',
        cref: 'cref 094821-g/sp',
        cnpj: '11.222.333/0001-81',
      }),
    ).toMatchObject({
      phoneNumber: '11987654321',
      cref: '094821GSP',
      cnpj: '11222333000181',
    });
  });

  it('keeps values already sent without mask', () => {
    const stored = {
      phoneNumber: '11987654321',
      cref: '094821GSP',
      cnpj: '11222333000181',
    };
    expect(signUpSchema.parse({ ...input, ...stored })).toMatchObject(stored);
  });

  it('keeps area code 55 of a number without country code', () => {
    expect(
      signUpSchema.parse({ ...input, phoneNumber: '(55) 99876-5432' }).phoneNumber,
    ).toBe('55998765432');
  });

  it('accepts the alphanumeric CNPJ', () => {
    expect(
      signUpSchema.parse({ ...input, cnpj: '12.abc.345/01de-35' }).cnpj,
    ).toBe('12ABC34501DE35');
    expect(accepts({ cnpj: '12ABC34501DE35' })).toBe(true);
  });

  it('reports a malformed CNPJ once', () => {
    const result = signUpSchema.safeParse({ ...input, cnpj: 'string' });
    expect(result.error?.issues).toHaveLength(1);
  });

  it.each([
    ['phone without area code', { phoneNumber: '98765-4321' }],
    ['CREF without category and state', { cref: '094821' }],
    ['CNPJ with a wrong check digit', { cnpj: '11.222.333/0001-82' }],
    ['CNPJ of repeated digits', { cnpj: '00000000000000' }],
    ['name with a control character', { name: 'Ana\0Souza' }],
    ['short password', { password: '1234567' }],
  ])('refuses a %s', (_label, extra) => {
    expect(accepts(extra)).toBe(false);
  });
});
