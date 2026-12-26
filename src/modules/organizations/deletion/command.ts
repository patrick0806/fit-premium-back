import {
  DeletionRefused,
  type OrganizationDeletionService,
} from './organizationDeletion.service';

export const USAGE =
  'Usage: pnpm run organization:delete <id> [--confirm "<exact name>" | --files-only]';

/**
 * Without options it only shows what would be erased. The output never carries
 * data of students; the name of the organization is shown to be checked.
 */
export async function runOrganizationDeletion(
  args: string[],
  service: OrganizationDeletionService,
  print: (line: string) => void,
): Promise<void> {
  const [id, option, value, ...rest] = args.filter((arg) => arg !== '--');
  const valid =
    id &&
    !rest.length &&
    (option === undefined ||
      (option === '--confirm' && value !== undefined) ||
      (option === '--files-only' && value === undefined));
  if (!valid) throw new DeletionRefused(USAGE);

  if (option === '--files-only') {
    const files = await service.deleteLeftoverFiles(id);
    print(`Removed ${files} files of ${id}.`);
    return;
  }
  if (option === '--confirm') {
    const files = await service.delete(id, value);
    print(`Organization ${id} deleted, with ${files} files.`);
    return;
  }
  const { name, students, sessions, files } = await service.preview(id);
  print(`Nothing was deleted. This would erase "${name}" (${id}):`);
  print(
    `students: ${students}, training sessions: ${sessions}, files: ${files}.`,
  );
  print(
    `To delete: pnpm run organization:delete ${id} --confirm "<exact name>"`,
  );
}
