import { afterEach, describe, expect, it } from 'vitest';
import { TrainingSessionStatus } from '@config/database/schema';
import { sessionDay, sessionStatus } from '../sessionDay';

const originalZone = process.env.TZ;
afterEach(() => {
  process.env.TZ = originalZone;
});

// Brasília is UTC-3: midnight there is 03:00 UTC.
const beforeMidnight = new Date('2026-03-11T02:59:59Z');
const midnight = new Date('2026-03-11T03:00:00Z');

describe.each(['UTC', 'Asia/Tokyo', 'America/Los_Angeles'])(
  'session day with the process in %s',
  (zone) => {
    it('turns at midnight of Brasília', () => {
      process.env.TZ = zone;

      expect(sessionDay(beforeMidnight)).toBe('2026-03-10');
      expect(sessionDay(midnight)).toBe('2026-03-11');
    });
  },
);

describe('session status', () => {
  const open = {
    status: TrainingSessionStatus.IN_PROGRESS,
    day: '2026-03-10',
  };

  it('stays open until the day ends', () => {
    expect(sessionStatus(open, beforeMidnight)).toBe('IN_PROGRESS');
    expect(sessionStatus(open, midnight)).toBe('INCOMPLETE');
  });

  it('never changes a closed session', () => {
    for (const status of [
      TrainingSessionStatus.COMPLETED,
      TrainingSessionStatus.INCOMPLETE,
    ]) {
      expect(sessionStatus({ ...open, status }, midnight)).toBe(status);
    }
  });
});
