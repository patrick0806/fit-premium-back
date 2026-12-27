import { Injectable } from '@nestjs/common';
import { MeasurementAuthor } from '@config/database/schema';
import { MeasurementsRepository, StudentsRepository } from '@shared/repository';
import { studentNotFound } from '@shared/students/errors';
import {
  consentMissing,
  measurementNotFound,
  measurementOfCoach,
} from '../../errors';
import type { MeasurementDto } from '../../measurements.schema';
import { toMeasurement } from '../../measurementView';

/** Whose measures, and who is writing. */
export type Target = {
  organizationId: string;
  studentId: string;
  author: MeasurementAuthor;
};

@Injectable()
export class MeasurementRecordsService {
  constructor(
    private readonly measurements: MeasurementsRepository,
    private readonly students: StudentsRepository,
  ) {}

  async list(target: Target) {
    const { organizationId, studentId } = await this.owned(target);
    const consent = await this.measurements.findConsent(
      organizationId,
      studentId,
    );
    const records = await this.measurements.list(organizationId, studentId);
    return {
      consent: consent && {
        version: consent.version,
        acceptedAt: consent.acceptedAt.toISOString(),
      },
      records: records.map(toMeasurement),
    };
  }

  async create(target: Target, values: MeasurementDto) {
    const { organizationId, studentId, author } = await this.owned(target);
    const row = await this.measurements.insert(
      organizationId,
      studentId,
      author,
      values,
    );
    if (!row) throw consentMissing();
    return toMeasurement(row);
  }

  async update(target: Target, id: string, values: MeasurementDto) {
    await this.writable(target, id);
    const row = await this.measurements.update(
      target.organizationId,
      target.studentId,
      id,
      values,
    );
    // Gone meanwhile, as when the consent is withdrawn.
    if (!row) throw measurementNotFound();
    return toMeasurement(row);
  }

  async remove(target: Target, id: string) {
    await this.writable(target, id);
    await this.measurements.delete(target.organizationId, target.studentId, id);
  }

  /** The student changes only what the student wrote. */
  private async writable(target: Target, id: string) {
    const { organizationId, studentId, author } = await this.owned(target);
    const row = await this.measurements.findById(organizationId, studentId, id);
    if (!row) throw measurementNotFound();
    if (author === MeasurementAuthor.STUDENT && row.author !== author) {
      throw measurementOfCoach();
    }
  }

  private async owned(target: Target) {
    const student = await this.students.findById(
      target.organizationId,
      target.studentId,
    );
    if (!student) throw studentNotFound();
    return target;
  }
}
