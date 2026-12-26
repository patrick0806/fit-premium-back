import { describe, expect, it, vi, beforeEach } from 'vitest';
import { ConflictException } from '@nestjs/common';
import { SignUpService } from '../signUp.service';
import { LEGAL_VERSIONS } from '@shared/constants';

const NOW = new Date('2026-12-23T12:00:00.000Z');

const input = {
  name: 'Ana Souza',
  organizationName: 'Ana Souza Personal',
  phoneNumber: '11987654321',
  cref: '094821GSP',
  cnpj: '11222333000181',
  email: 'ana@example.com',
  password: 'senha-forte-123',
  termsVersion: LEGAL_VERSIONS.TERMS,
  privacyVersion: LEGAL_VERSIONS.PRIVACY_POLICY,
};

describe('SignUpService', () => {
  let usersRepository: {
    findByEmail: ReturnType<typeof vi.fn>;
    findByPhone: ReturnType<typeof vi.fn>;
  };
  let accountsRepository: { create: ReturnType<typeof vi.fn> };
  let passwordHasher: { hash: ReturnType<typeof vi.fn> };
  let service: SignUpService;

  beforeEach(() => {
    usersRepository = {
      findByEmail: vi.fn().mockResolvedValue(null),
      findByPhone: vi.fn().mockResolvedValue(null),
    };
    accountsRepository = {
      create: vi.fn().mockImplementation(async (data) => ({
        user: { id: 'user-1', email: data.email, name: data.name },
        organization: { id: 'org-1', name: data.organizationName },
        subscription: { trialEndsAt: data.trialEndsAt },
      })),
    };
    passwordHasher = { hash: vi.fn().mockResolvedValue('hashed') };
    service = new SignUpService(
      usersRepository as never,
      accountsRepository as never,
      passwordHasher as never,
    );
  });

  it('creates the account with the legal records and a trial that ends exactly fourteen days later', async () => {
    const account = await service.execute(input, NOW);

    expect(passwordHasher.hash).toHaveBeenCalledWith('senha-forte-123');
    expect(accountsRepository.create).toHaveBeenCalledWith(
      expect.objectContaining({
        email: 'ana@example.com',
        password: 'hashed',
        organizationName: 'Ana Souza Personal',
        phoneNumber: '11987654321',
        cref: '094821GSP',
        cnpj: '11222333000181',
        acceptedAt: NOW,
        trialEndsAt: new Date('2027-01-06T12:00:00.000Z'),
        legal: [
          { document: 'TERMS', version: LEGAL_VERSIONS.TERMS },
          { document: 'PRIVACY_POLICY', version: LEGAL_VERSIONS.PRIVACY_POLICY },
        ],
      }),
    );
    expect(account.user.id).toBe('user-1');
  });

  it('refuses an email that already has an account, without creating anything', async () => {
    usersRepository.findByEmail.mockResolvedValue({ id: 'existing' });

    await expect(service.execute(input, NOW)).rejects.toBeInstanceOf(ConflictException);
    expect(accountsRepository.create).not.toHaveBeenCalled();
  });

  it('reports a conflict when the database refuses a concurrent duplicate', async () => {
    accountsRepository.create.mockResolvedValue('email');

    await expect(service.execute(input, NOW)).rejects.toBeInstanceOf(ConflictException);
  });

  it('refuses a phone that already has an account', async () => {
    usersRepository.findByPhone.mockResolvedValue({ id: 'existing' });

    await expect(service.execute(input, NOW)).rejects.toMatchObject({
      errorCode: 'phone_taken',
    });
    expect(accountsRepository.create).not.toHaveBeenCalled();
  });

  it('reports a phone taken by a concurrent sign-up', async () => {
    accountsRepository.create.mockResolvedValue('phone');

    await expect(service.execute(input, NOW)).rejects.toMatchObject({
      errorCode: 'phone_taken',
    });
  });

  it('does not look for a phone that was not given', async () => {
    await service.execute({ ...input, phoneNumber: undefined }, NOW);

    expect(usersRepository.findByPhone).not.toHaveBeenCalled();
  });

  it('refuses a stale legal version and asks the person to reload the page', async () => {
    await expect(
      service.execute({ ...input, termsVersion: '2020-01-01' }, NOW),
    ).rejects.toThrow(/Reload the page/);
    expect(accountsRepository.create).not.toHaveBeenCalled();
  });
});
