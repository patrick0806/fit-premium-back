import { Injectable } from '@nestjs/common';
import { addDays, format, parseISO, startOfWeek } from 'date-fns';
import { StudentStatus } from '@config/database/schema';
import { OverviewRepository } from '@shared/repository';
import type { OverviewData } from '@shared/repository/overview.repository';
import { INACTIVE_AFTER_DAYS, inactiveDays } from '@shared/training/inactivity';
import {
  expectedSevenths,
  monthlyFrequency,
  monthPeriod,
} from '@shared/training/monthlyFrequency';
import { sessionDay, sessionStatus } from '@shared/training/sessionDay';
import type { OverviewResponse } from './get.schema';

const RECENT = 8;

const shift = (day: string, days: number) =>
  format(addDays(parseISO(day), days), 'yyyy-MM-dd');

/** The month of every student, by the same rule each one of them sees. */
function monthOf(data: OverviewData, today: string) {
  let done = 0;
  let sevenths = 0;
  const students = data.students.map(({ id, activatedAt, planName }) => {
    const period =
      activatedAt &&
      monthPeriod(today.slice(0, 7), sessionDay(activatedAt), today);
    if (!period) {
      return { studentId: id, planName, frequency: null };
    }
    const own = {
      period,
      changes: data.changes.filter((row) => row.studentId === id),
      suspensions: data.suspensions.filter((row) => row.studentId === id),
      completed: data.completed.filter(
        (row) => row.studentId === id && row.day >= period.from,
      ).length,
    };
    const expected = expectedSevenths(period, own.changes, own.suspensions);
    if (expected) {
      done += own.completed;
      sevenths += expected;
    }
    return { studentId: id, planName, frequency: monthlyFrequency(own) };
  });
  return {
    students,
    month: {
      completed: done,
      expected: Math.round((sevenths * 10) / 7) / 10,
      percent: sevenths ? Math.round((done * 700) / sevenths) : null,
    },
  };
}

/** Active students with a plan who stopped training, the longest first. */
function inactiveOf(data: OverviewData, now: Date) {
  const lastDays = new Map(
    data.lastCompleted.map((row) => [row.studentId, row.day]),
  );
  return data.students
    .flatMap((student) => {
      const { id, name, phoneNumber, activatedAt } = student;
      if (
        student.status !== StudentStatus.ACTIVE ||
        !student.planName ||
        !activatedAt
      ) {
        return [];
      }
      const lastCompletedDay = lastDays.get(id) ?? null;
      const days = inactiveDays(
        {
          activatedAt,
          lastCompletedDay,
          changes: data.changes.filter((row) => row.studentId === id),
          suspensions: data.suspensions.filter((row) => row.studentId === id),
        },
        now,
      );
      return days < INACTIVE_AFTER_DAYS
        ? []
        : [{ studentId: id, name, phoneNumber, days, lastCompletedDay }];
    })
    .sort((a, b) => b.days - a.days || a.name.localeCompare(b.name, 'pt-BR'));
}

@Injectable()
export class GetOverviewService {
  constructor(private readonly overview: OverviewRepository) {}

  async execute(
    organizationId: string,
    now: Date = new Date(),
  ): Promise<OverviewResponse> {
    const today = sessionDay(now);
    const monday = format(
      startOfWeek(parseISO(today), { weekStartsOn: 1 }),
      'yyyy-MM-dd',
    );
    const lastMonday = shift(monday, -7);
    const firstOfMonth = `${today.slice(0, 7)}-01`;
    const data = await this.overview.read(
      organizationId,
      lastMonday < firstOfMonth ? lastMonday : firstOfMonth,
      RECENT,
    );

    const on = (day: string) =>
      data.completed.filter((row) => row.day === day).length;
    const days = Array.from({ length: 7 }, (_, index) => {
      const day = shift(monday, index);
      return { day, completed: on(day), previous: on(shift(day, -7)) };
    });

    return {
      today,
      week: {
        days,
        total: days.reduce((sum, day) => sum + day.completed, 0),
        previousTotal: days.reduce((sum, day) => sum + day.previous, 0),
      },
      ...monthOf(data, today),
      inactive: inactiveOf(data, now),
      recentSessions: data.recent.map((session) => ({
        ...session,
        status: sessionStatus(session, now),
      })),
    };
  }
}
