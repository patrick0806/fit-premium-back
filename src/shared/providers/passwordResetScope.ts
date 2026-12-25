import { AsyncLocalStorage } from 'node:async_hooks';

/*
 * `PasswordResetService.reset()` also marks the address verified. The product
 * rule is that a reset does not replace the email verification, so the call
 * runs in this scope and the verification handler refuses inside it.
 */
const scope = new AsyncLocalStorage<boolean>();

export const resetWithoutVerifyingEmail = <T>(work: () => Promise<T>): Promise<T> =>
  scope.run(true, work);

export const isResettingPassword = (): boolean => scope.getStore() === true;
