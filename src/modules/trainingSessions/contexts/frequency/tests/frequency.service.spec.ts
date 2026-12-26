import { describe, expect, it, vi } from 'vitest';
import type { MonthlyFrequencyService } from '../../monthlyFrequency.service';
import { OwnFrequencyService } from '../frequency.service';

describe('OwnFrequencyService', () => {
  it('reads only the signed-in student', async () => {
    const execute = vi.fn().mockResolvedValue({ frequency: null });
    const service = new OwnFrequencyService({
      execute,
    } as unknown as MonthlyFrequencyService);
    const student = { organizationId: 'org', id: 's1' };

    await expect(
      service.execute(student as never, { month: '2026-11' }),
    ).resolves.toEqual({ frequency: null });
    expect(execute).toHaveBeenCalledWith('org', 's1', { month: '2026-11' });
  });
});
