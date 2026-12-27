import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MeasurementAuthor } from '@config/database/schema';
import type {
  MeasurementsRepository,
  StudentsRepository,
} from '@shared/repository';
import type { MeasurementDto } from '../../../measurements.schema';
import { MeasurementRecordsService } from '../records.service';

const values = { day: '2026-12-01', weightKg: 70 } as MeasurementDto;
const coach = {
  organizationId: 'org',
  studentId: 'student',
  author: MeasurementAuthor.COACH,
};
const student = { ...coach, author: MeasurementAuthor.STUDENT };
const row = { id: 'm', author: MeasurementAuthor.COACH, ...values };

describe('MeasurementRecordsService', () => {
  const measurements = {
    findConsent: vi.fn(),
    list: vi.fn(),
    insert: vi.fn(),
    findById: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  };
  const students = { findById: vi.fn() };
  let service: MeasurementRecordsService;

  beforeEach(() => {
    vi.resetAllMocks();
    students.findById.mockResolvedValue({ id: 'student' });
    measurements.findConsent.mockResolvedValue(null);
    measurements.list.mockResolvedValue([row]);
    measurements.insert.mockResolvedValue(row);
    measurements.findById.mockResolvedValue(row);
    measurements.update.mockResolvedValue(row);
    service = new MeasurementRecordsService(
      measurements as unknown as MeasurementsRepository,
      students as unknown as StudentsRepository,
    );
  });

  it('lists with the consent, or its absence', async () => {
    await expect(service.list(coach)).resolves.toMatchObject({
      consent: null,
      records: [{ id: 'm', weightKg: 70 }],
    });
    measurements.findConsent.mockResolvedValue({
      version: 'v',
      acceptedAt: new Date('2026-12-01T12:00:00Z'),
    });
    await expect(service.list(coach)).resolves.toMatchObject({
      consent: { acceptedAt: '2026-12-01T12:00:00.000Z' },
    });
  });

  it('records for the student of the organization with who wrote', async () => {
    await service.create(student, values);

    expect(students.findById).toHaveBeenCalledWith('org', 'student');
    expect(measurements.insert).toHaveBeenCalledWith(
      'org',
      'student',
      'STUDENT',
      values,
    );
  });

  it('records nothing without consent', async () => {
    measurements.insert.mockResolvedValue(null);

    await expect(service.create(coach, values)).rejects.toMatchObject({
      response: { errorCode: 'health_consent_missing' },
    });
  });

  it('treats a student of another organization as unknown', async () => {
    students.findById.mockResolvedValue(null);

    await expect(service.create(coach, values)).rejects.toMatchObject({
      status: 404,
    });
    expect(measurements.insert).not.toHaveBeenCalled();
  });

  it('keeps the student away from what the coach wrote', async () => {
    for (const act of [
      () => service.update(student, 'm', values),
      () => service.remove(student, 'm'),
    ]) {
      await expect(act()).rejects.toMatchObject({
        response: { errorCode: 'measurement_of_coach' },
      });
    }
    expect(measurements.delete).not.toHaveBeenCalled();
  });

  it('lets the coach change any, and the student their own', async () => {
    measurements.findById.mockResolvedValue({
      ...row,
      author: MeasurementAuthor.STUDENT,
    });
    await service.update(coach, 'm', values);
    await service.remove(student, 'm');

    expect(measurements.delete).toHaveBeenCalledWith('org', 'student', 'm');
  });

  it('answers not found for a missing record', async () => {
    measurements.findById.mockResolvedValue(null);

    await expect(service.remove(coach, 'm')).rejects.toMatchObject({
      response: { errorCode: 'measurement_not_found' },
    });
  });
});
