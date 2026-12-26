import type { StorageDisk } from '@nestjs/storage';
import type { OrganizationDeletionRepository } from './organizationDeletion.repository';
import { listOrganizationFiles } from './organizationFiles';

/** A refusal the operator can act on; nothing was changed. */
export class DeletionRefused extends Error {}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Permanent deletion of an organization: database first, then files. A failure
 * in the database keeps it whole; in the storage, leaves files that no record
 * reaches and that `deleteLeftoverFiles` removes. Also meant for the retention
 * routine, once billing records the end of the paid period.
 */
export class OrganizationDeletionService {
  constructor(
    private readonly repository: OrganizationDeletionRepository,
    private readonly disk: StorageDisk,
  ) {}

  /** What would be erased. Changes nothing. */
  async preview(id: string) {
    this.assertId(id);
    const summary = await this.repository.summarize(id);
    if (!summary) throw new DeletionRefused('Organization not found.');
    const files = await listOrganizationFiles(this.disk, id);
    return { ...summary, files: files.length };
  }

  /** Returns how many files were removed. */
  async delete(id: string, name: string): Promise<number> {
    this.assertId(id);
    const outcome = await this.repository.remove(id, name);
    if (outcome === 'not_found') {
      throw new DeletionRefused(
        'Organization not found. To remove files left behind, use --files-only.',
      );
    }
    if (outcome === 'name_mismatch') {
      throw new DeletionRefused(
        'The name does not match. Nothing was deleted.',
      );
    }
    return this.removeFiles(id);
  }

  /** Only for an organization already gone, whose name cannot be checked. */
  async deleteLeftoverFiles(id: string): Promise<number> {
    this.assertId(id);
    if (await this.repository.summarize(id)) {
      throw new DeletionRefused(
        'The organization still exists. Use --confirm "<name>".',
      );
    }
    return this.removeFiles(id);
  }

  /** The id builds the prefixes: anything else could match other folders. */
  private assertId(id: string) {
    if (!UUID.test(id)) throw new DeletionRefused('Invalid organization id.');
  }

  private async removeFiles(id: string): Promise<number> {
    const keys = await listOrganizationFiles(this.disk, id);
    if (keys.length) await this.disk.delete(keys);
    return keys.length;
  }
}
