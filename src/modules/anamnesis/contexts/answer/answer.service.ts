import { ConflictException, Injectable } from '@nestjs/common';
import { ANAMNESIS_VERSION } from '@shared/constants/legal';
import { AnamnesesRepository } from '@shared/repository';
import { anamnesisNotRequested } from '@shared/students/errors';
import type { StudentPrincipal } from '@shared/students/studentAuth.provider';
import { sessionDay } from '@shared/training/sessionDay';
import type { AnswerDto } from '../../anamnesis.schema';

/** Only the student answers, accepting the text in the same submission. */
@Injectable()
export class AnswerAnamnesisService {
  constructor(private readonly anamneses: AnamnesesRepository) {}

  async execute(
    { organizationId, id }: StudentPrincipal,
    { consentVersion, answers }: AnswerDto,
    now: Date = new Date(),
  ) {
    if (consentVersion !== ANAMNESIS_VERSION) {
      throw new ConflictException('The text changed', {
        errorCode: 'legal_outdated',
      });
    }
    const { weightKg, heightCm } = answers;
    const saved = await this.anamneses.answer(organizationId, id, {
      answers,
      consentVersion,
      measure:
        weightKg === null && heightCm === null
          ? null
          : { day: sessionDay(now), weightKg, heightCm },
    });
    if (!saved) throw anamnesisNotRequested();
  }
}
