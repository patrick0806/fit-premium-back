import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';

export const templateNotFound = () =>
  new NotFoundException('Template not found', {
    errorCode: 'template_not_found',
  });

export const planNotFound = () =>
  new NotFoundException('The student has no plan', {
    errorCode: 'plan_not_found',
  });

export const trainingExerciseNotFound = () =>
  new NotFoundException('Exercise not found', {
    errorCode: 'exercise_not_found',
  });

export const planExists = () =>
  new ConflictException('The student already has a plan', {
    errorCode: 'plan_exists',
  });

export const planChanged = () =>
  new ConflictException('The plan changed since it was read', {
    errorCode: 'plan_changed',
  });

/** Each library exercise appears once in a workout. */
export const exerciseRepeated = () =>
  new BadRequestException('Exercise repeated in the workout', {
    errorCode: 'exercise_repeated',
  });

/** A workout or exercise id that is not part of the plan being saved. */
export const planItemNotFound = () =>
  new BadRequestException('Item is not part of the plan', {
    errorCode: 'plan_item_not_found',
  });
