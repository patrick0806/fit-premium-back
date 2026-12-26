import { ConflictException } from '@nestjs/common';
import { LegalDocument } from '@config/database/schema';
import { LEGAL_VERSIONS } from '@shared/constants/legal';

export interface LegalVersion {
  document: LegalDocument;
  version: string;
}

/** What has to be accepted today. */
export const currentDocuments = (): LegalVersion[] => [
  { document: LegalDocument.TERMS, version: LEGAL_VERSIONS.TERMS },
  {
    document: LegalDocument.PRIVACY_POLICY,
    version: LEGAL_VERSIONS.PRIVACY_POLICY,
  },
];

export const isCurrent = ({ document, version }: LegalVersion): boolean =>
  currentDocuments().some(
    (current) => current.document === document && current.version === version,
  );

export const legalOutdated = () =>
  new ConflictException(
    'Legal documents were updated. Reload the page and accept them again.',
    { errorCode: 'legal_outdated' },
  );
