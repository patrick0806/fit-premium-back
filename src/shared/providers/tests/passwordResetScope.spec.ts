import { describe, expect, it } from 'vitest';
import {
  isResettingPassword,
  resetWithoutVerifyingEmail,
} from '../passwordResetScope';

describe('password reset scope', () => {
  it('is known only to the work that runs inside it', async () => {
    let release!: () => void;
    const blocked = new Promise<void>((resolve) => (release = resolve));
    const reset = resetWithoutVerifyingEmail(async () => {
      await blocked;
      return isResettingPassword();
    });

    // A concurrent request, while the reset is still running.
    expect(isResettingPassword()).toBe(false);
    release();

    await expect(reset).resolves.toBe(true);
    expect(isResettingPassword()).toBe(false);
  });
});
