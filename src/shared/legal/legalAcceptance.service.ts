import { Injectable } from '@nestjs/common';
import {
  LegalAcceptancesRepository,
  type LegalPerson,
} from '@shared/repository/legalAcceptances.repository';
import {
  currentDocuments,
  isCurrent,
  legalOutdated,
  type LegalVersion,
} from './documents';

/** Acceptance of the legal documents, of owners and students alike. */
@Injectable()
export class LegalAcceptanceService {
  constructor(private readonly repository: LegalAcceptancesRepository) {}

  async pending(person: LegalPerson): Promise<LegalVersion[]> {
    const accepted = await this.repository.findByPerson(person);
    return currentDocuments().filter(
      (current) =>
        !accepted.some(
          (item) =>
            item.document === current.document &&
            item.version === current.version,
        ),
    );
  }

  /** All or nothing: an outdated version refuses the whole request. */
  async accept(
    person: LegalPerson,
    documents: LegalVersion[],
    now: Date = new Date(),
  ): Promise<void> {
    if (!documents.every(isCurrent)) {
      throw legalOutdated();
    }
    await this.repository.insert(person, documents, now);
  }
}
