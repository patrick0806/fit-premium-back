import { slugSchema } from '@shared/brand/slug';
import { studentAccessAddress } from '@shared/students/accessAddress';
import type { OrganizationAddressRepository } from './addressChange.repository';

/** A refusal the operator can act on; nothing was changed. */
export class AddressChangeRefused extends Error {}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const REFUSALS = {
  not_found: 'Organization not found.',
  current_mismatch:
    'The current address does not match. Nothing was changed.',
  taken: 'The address is already in use.',
};

/** The exceptional change of the address of an organization, by the operator. */
export class OrganizationAddressService {
  constructor(
    private readonly repository: OrganizationAddressRepository,
    private readonly appUrl: string,
  ) {}

  /** What would change. Changes nothing. */
  async preview(id: string, next: string, now: Date = new Date()) {
    this.assertInput(id, next);
    const summary = await this.repository.summarize(id, now);
    if (!summary) throw new AddressChangeRefused(REFUSALS.not_found);
    if (summary.slug === next) {
      throw new AddressChangeRefused('This is already the address.');
    }
    if (await this.repository.isTaken(next)) {
      throw new AddressChangeRefused(REFUSALS.taken);
    }
    return {
      ...summary,
      from: this.addresses(summary.slug),
      to: this.addresses(next),
    };
  }

  async change(
    id: string,
    current: string,
    next: string,
    now: Date = new Date(),
  ): Promise<void> {
    this.assertInput(id, next);
    if (current === next) {
      throw new AddressChangeRefused('This is already the address.');
    }
    const outcome = await this.repository.change(id, current, next, now);
    if (outcome !== 'changed') {
      throw new AddressChangeRefused(REFUSALS[outcome]);
    }
  }

  private assertInput(id: string, next: string) {
    if (!UUID.test(id)) {
      throw new AddressChangeRefused('Invalid organization id.');
    }
    if (!slugSchema.safeParse(next).success) {
      throw new AddressChangeRefused(
        'Invalid or reserved address: 3 to 50 lower case letters, numbers and single hyphens.',
      );
    }
  }

  private addresses(slug: string) {
    const root = this.appUrl.replace(/\/$/, '');
    return {
      page: `${root}/p/${slug}`,
      students: studentAccessAddress(root, slug),
    };
  }
}
