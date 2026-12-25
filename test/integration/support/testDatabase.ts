/** The suite erases every table, so it only runs on a database made for it. */
export function assertTestDatabase(name: string | undefined): asserts name is string {
  if (!name?.endsWith('_test')) {
    throw new Error(
      `Refusing to run integration tests on database "${name}": its name must end in "_test".`,
    );
  }
}
