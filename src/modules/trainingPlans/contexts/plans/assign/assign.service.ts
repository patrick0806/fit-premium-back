import { Injectable } from '@nestjs/common';
import { TrainingPlansRepository } from '@shared/repository';
import { studentNotFound } from '@shared/students/errors';
import { studentLimitReached } from '@shared/subscriptions/errors';
import type { AssignPlanDto } from '@shared/training/content.schema';
import { planExists, templateNotFound } from '@shared/training/errors';
import { findReady, readyRows } from '../../readyTemplates/readyContent';
import { cloneContent, holdFiles, resolveContent } from '../../resolveContent';

/** The student has one plan: the new one takes the place of the current. */
@Injectable()
export class AssignPlanService {
  constructor(private readonly plansRepository: TrainingPlansRepository) {}

  execute(organizationId: string, studentId: string, data: AssignPlanDto) {
    return this.plansRepository.transaction(organizationId, async (writer) => {
      if (!(await writer.seatForPlan(studentId))) throw studentLimitReached();
      if (!(await writer.lockStudent(studentId))) throw studentNotFound();
      const current = await writer.findStudentPlan(studentId);
      // A screen that does not know of the plan cannot erase it.
      if (current && !data.replace) throw planExists();

      let rows;
      if (data.templateId) {
        const template = await writer.lockTemplate(data.templateId, 'share');
        if (!template) throw templateNotFound();
        rows = cloneContent(template);
        await holdFiles(writer, rows);
      } else if (data.readyTemplateKey) {
        rows = await readyRows(writer, findReady(data.readyTemplateKey));
      } else {
        const content = { name: data.name!, workouts: data.workouts! };
        rows = await resolveContent(writer, content, null);
      }

      if (current) await writer.remove(current.id);
      await writer.insert(studentId, rows);
      const frequency = await writer.currentFrequency(studentId);
      if (frequency !== data.weeklyFrequency) {
        await writer.recordFrequency(studentId, data.weeklyFrequency);
      }
    });
  }
}
