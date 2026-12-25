import { vi, type Mock } from 'vitest';
import {
  Plan,
  StudentStatus,
  SubscriptionStatus,
} from '@config/database/schema';
import type { StudentsRepository } from '@shared/repository';
import type { LockedSeats } from '@shared/repository/students.repository';
import { subscriptionRequired } from '@shared/subscriptions/errors';
import type { SubscriptionAccessService } from '@shared/subscriptions/subscriptionAccess.service';

export interface FakeSeats {
  seats: { insertPending: Mock; activate: Mock };
  repository: { withSeatLock: Mock; revokeSessions: Mock };
  students: StudentsRepository;
  access: SubscriptionAccessService;
}

/** A locked organization holding one student `s1`, unless told otherwise. */
export function fakeSeats({
  status = StudentStatus.PENDING as StudentStatus | null,
  activeStudents = 0,
  blocked = false,
  taken = null as 'email' | 'phone' | null,
} = {}): FakeSeats {
  const student = status && { id: 's1', status };
  const seats = {
    subscription: {
      plan: Plan.BASIC,
      status: SubscriptionStatus.TRIAL,
      trialEndsAt: new Date(0),
    },
    activeStudents,
    findStudent: vi.fn().mockResolvedValue(student),
    insertPending: vi.fn(
      async (data) =>
        taken ?? { id: 's1', status: StudentStatus.PENDING, ...data },
    ),
    activate: vi.fn(async (id) => ({ id, status: StudentStatus.ACTIVE })),
  };
  const repository = {
    withSeatLock: vi.fn(
      (_org: string, work: (locked: LockedSeats) => Promise<unknown>) =>
        work(seats as unknown as LockedSeats),
    ),
    suspendActive: vi
      .fn()
      .mockResolvedValue(
        status === StudentStatus.ACTIVE
          ? { id: 's1', status: StudentStatus.SUSPENDED }
          : null,
      ),
    findById: vi.fn().mockResolvedValue(student),
    revokeSessions: vi.fn(),
  };
  const access = {
    assertAllowed: vi.fn(() => {
      if (blocked) throw subscriptionRequired();
    }),
  };
  return {
    seats,
    repository,
    students: repository as unknown as StudentsRepository,
    access: access as unknown as SubscriptionAccessService,
  };
}
