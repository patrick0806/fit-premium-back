import { Logger } from '@nestjs/common';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  AccessRecordsPurgeService,
  PURGE_INTERVAL_MS,
} from '../accessRecordsPurge.service';

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('AccessRecordsPurgeService', () => {
  it('runs on start and every hour, until the API stops', async () => {
    const deleteExpired = vi.fn().mockResolvedValue(undefined);
    const service = new AccessRecordsPurgeService({ deleteExpired } as never);

    await service.onApplicationBootstrap();
    expect(deleteExpired).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(2 * PURGE_INTERVAL_MS);
    expect(deleteExpired).toHaveBeenCalledTimes(3);

    service.onModuleDestroy();
    await vi.advanceTimersByTimeAsync(2 * PURGE_INTERVAL_MS);
    expect(deleteExpired).toHaveBeenCalledTimes(3);
  });

  it('starts the API even when it fails, and tries again', async () => {
    const error = vi
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => {});
    const deleteExpired = vi
      .fn()
      .mockRejectedValueOnce(new Error('connection lost'))
      .mockResolvedValue(undefined);
    const service = new AccessRecordsPurgeService({ deleteExpired } as never);

    await expect(service.onApplicationBootstrap()).resolves.toBeUndefined();
    expect(error).toHaveBeenCalledWith(
      expect.objectContaining({ category: 'access_record.purge_failed' }),
    );
    await vi.advanceTimersByTimeAsync(PURGE_INTERVAL_MS);
    expect(deleteExpired).toHaveBeenCalledTimes(2);
    service.onModuleDestroy();
  });
});
