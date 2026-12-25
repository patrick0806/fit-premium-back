import { PasswordHasher } from '@nestjs/authentication';
import { ConflictException, Injectable } from '@nestjs/common';
import { LEGAL_VERSIONS, TRIAL_DURATION_MS } from '@shared/constants';
import { LegalDocument } from '@config/database/schema';
import { AccountsRepository, UsersRepository } from '@shared/repository';
import { emailTaken, phoneTaken } from '@shared/validation/accountErrors';
import type { SignUpDto } from './signUp.schema';

export type SignUpInput = Omit<SignUpDto, 'termsAccepted' | 'privacyAcknowledged'>;

@Injectable()
export class SignUpService {
  constructor(
    private readonly usersRepository: UsersRepository,
    private readonly accountsRepository: AccountsRepository,
    private readonly passwordHasher: PasswordHasher,
  ) {}

  /** Creates the organization, its owner, the trial and legal records as one unit. */
  async execute(input: SignUpInput, now: Date = new Date()) {
    if (
      input.termsVersion !== LEGAL_VERSIONS.TERMS ||
      input.privacyVersion !== LEGAL_VERSIONS.PRIVACY_POLICY
    ) {
      throw new ConflictException(
        'Legal documents were updated. Reload the page and accept them again.',
        { errorCode: 'legal_outdated' },
      );
    }

    if (await this.usersRepository.findByEmail(input.email)) {
      throw emailTaken();
    }

    if (
      input.phoneNumber &&
      (await this.usersRepository.findByPhone(input.phoneNumber))
    ) {
      throw phoneTaken();
    }

    const account = await this.accountsRepository.create({
      name: input.name,
      email: input.email,
      password: await this.passwordHasher.hash(input.password),
      phoneNumber: input.phoneNumber,
      cref: input.cref,
      organizationName: input.organizationName,
      cnpj: input.cnpj,
      legal: [
        { document: LegalDocument.TERMS, version: input.termsVersion },
        { document: LegalDocument.PRIVACY_POLICY, version: input.privacyVersion },
      ],
      acceptedAt: now,
      trialEndsAt: new Date(now.getTime() + TRIAL_DURATION_MS),
    });

    if (account === 'email') {
      throw emailTaken();
    }
    if (account === 'phone') {
      throw phoneTaken();
    }
    return account;
  }
}
