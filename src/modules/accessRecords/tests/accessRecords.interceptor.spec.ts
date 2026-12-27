import { lastValueFrom, of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { AccessRecordsInterceptor } from '../accessRecords.interceptor';

const request = {};
const context = {
  switchToHttp: () => ({ getRequest: () => request }),
} as never;

function build() {
  const record = vi.fn().mockResolvedValue(undefined);
  return {
    record,
    interceptor: new AccessRecordsInterceptor({ record } as never),
  };
}

describe('AccessRecordsInterceptor', () => {
  it('records an answer that grants access and returns the same object', async () => {
    const { record, interceptor } = build();
    const body = { accessToken: 'token', expiresIn: 900 };

    const answer = await lastValueFrom(
      interceptor.intercept(context, { handle: () => of(body) }),
    );

    expect(answer).toBe(body);
    expect(record.mock.calls).toEqual([['token', request]]);
  });

  it.each([
    [undefined],
    [null],
    ['text'],
    [[1]],
    [{ id: 'a' }],
    [{ accessToken: undefined }],
  ])('records nothing for %j', async (body) => {
    const { record, interceptor } = build();

    await expect(
      lastValueFrom(interceptor.intercept(context, { handle: () => of(body) })),
    ).resolves.toBe(body);
    expect(record).not.toHaveBeenCalled();
  });

  it('records nothing when the access is refused', async () => {
    const { record, interceptor } = build();
    const refusal = new Error('refused');

    await expect(
      lastValueFrom(
        interceptor.intercept(context, {
          handle: () => throwError(() => refusal),
        }),
      ),
    ).rejects.toBe(refusal);
    expect(record).not.toHaveBeenCalled();
  });
});
