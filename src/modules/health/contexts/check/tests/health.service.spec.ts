import { describe, expect, it, vi } from 'vitest';
import { HealthService } from '../health.service';

describe('HealthService', () => {
  it('runs the database probe through the health check', async () => {
    const execute = vi.fn().mockResolvedValue(undefined);
    const withTimeout = vi.fn().mockReturnValue('database-indicator');
    let probe: (() => Promise<unknown>) | undefined;
    const healthIndicator = {
      check: vi.fn().mockReturnValue({
        attempt: (fn: () => Promise<unknown>) => {
          probe = fn;
          return { withTimeout };
        },
      }),
    };
    const health = { check: vi.fn().mockResolvedValue({ status: 'ok' }) };
    const service = new HealthService(health as never, healthIndicator as never, { execute } as never);

    const result = await service.execute();
    await probe!();

    expect(result).toEqual({ status: 'ok' });
    expect(health.check).toHaveBeenCalledWith(['database-indicator']);
    expect(execute).toHaveBeenCalledTimes(1);
    expect(withTimeout).toHaveBeenCalledWith(5000);
  });
});
