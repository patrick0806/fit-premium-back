import type { StorageDisk } from '@nestjs/storage';

/** Every file of an organization is under one of these, by construction. */
const prefixes = (organizationId: string) => [
  `organizations/${organizationId}/`,
  `uploads/${organizationId}/`,
];

export async function listOrganizationFiles(
  disk: StorageDisk,
  organizationId: string,
): Promise<string[]> {
  const keys: string[] = [];
  for (const prefix of prefixes(organizationId)) {
    let cursor: string | undefined;
    do {
      const page = await disk.list({ prefix, cursor });
      keys.push(...page.entries.map((entry) => entry.key));
      cursor = page.cursor;
    } while (cursor);
  }
  return keys;
}
