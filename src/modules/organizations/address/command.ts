import {
  AddressChangeRefused,
  type OrganizationAddressService,
} from './addressChange.service';

export const USAGE =
  'Usage: pnpm run organization:slug <id> <new-address> [--confirm <current-address>]';

/** Without `--confirm` it only shows the impact. */
export async function runAddressChange(
  args: string[],
  service: OrganizationAddressService,
  print: (line: string) => void,
): Promise<void> {
  const [id, next, option, current, ...rest] = args.filter((a) => a !== '--');
  const valid =
    id &&
    next &&
    !rest.length &&
    (option === undefined || (option === '--confirm' && current));
  if (!valid) throw new AddressChangeRefused(USAGE);

  if (option === '--confirm') {
    await service.change(id, current, next);
    print(`Address of ${id} changed. Ask the owner to send it again.`);
    return;
  }
  const { slug, from, to, activeStudents, openLinks } = await service.preview(
    id,
    next,
  );
  print(`Nothing was changed. This would replace the address of ${id}:`);
  print(`page: ${from.page} -> ${to.page}`);
  print(`students: ${from.students} -> ${to.students}`);
  print(`active students: ${activeStudents}, open links: ${openLinks}.`);
  print(
    'WARNING: every address already sent stops working at once, with no redirect.',
  );
  print(`To change: pnpm run organization:slug ${id} ${next} --confirm ${slug}`);
}
