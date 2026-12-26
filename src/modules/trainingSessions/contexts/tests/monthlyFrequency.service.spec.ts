import { describe, expect, it } from 'vitest';
import { MonthlyFrequencyService } from '../monthlyFrequency.service';
import { fakeFrequency } from './fakeFrequency';

const now = new Date('2026-12-10T12:00:00-03:00');
const run = (month?: string, options = {}, instant = now) =>
  new MonthlyFrequencyService(fakeFrequency(options).repository).execute(
    'org',
    's1',
    { month },
    instant,
  );

describe('MonthlyFrequencyService', () => {
  it('answers the current month up to today by default', async () => {
    const fake = fakeFrequency({ completed: 4 });

    await expect(
      new MonthlyFrequencyService(fake.repository).execute(
        'org',
        's1',
        {},
        now,
      ),
    ).resolves.toEqual({
      frequency: {
        month: '2026-12',
        firstMonth: '2026-01',
        currentMonth: '2026-12',
        until: '2026-12-10',
        completed: 4,
        expected: 4.3,
        percent: 93,
      },
    });
    expect(fake.read).toHaveBeenCalledWith('org', 's1', expect.any(Function));
    expect(fake.countCompleted).toHaveBeenCalledWith({
      from: '2026-12-01',
      until: '2026-12-10',
    });
  });

  it('answers a closed month entirely', async () => {
    await expect(run('2026-11', { completed: 12 })).resolves.toMatchObject({
      frequency: { until: '2026-11-30', expected: 12.9, percent: 93 },
    });
  });

  it('takes the current month from Brasília', async () => {
    // Already January in UTC.
    const instant = new Date('2027-01-01T01:00:00Z');

    await expect(run(undefined, {}, instant)).resolves.toMatchObject({
      frequency: { month: '2026-12', until: '2026-12-31' },
    });
  });

  it.each(['2027-01', '2025-12'])('refuses %s', async (month) => {
    await expect(run(month)).rejects.toMatchObject({
      status: 400,
      errorCode: 'month_out_of_range',
    });
  });

  it('has no percentage with nothing expected', async () => {
    await expect(
      run('2026-11', { frequency: null, completed: 2 }),
    ).resolves.toMatchObject({
      frequency: { completed: 2, expected: 0, percent: null },
    });
  });

  it('has nothing for who never activated', async () => {
    await expect(run('2027-01', { activation: null })).resolves.toEqual({
      frequency: null,
    });
  });
});
