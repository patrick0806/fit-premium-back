import { z } from 'zod';
import { RANGES } from '@modules/measurements/measurements.schema';
import { hasNoNul } from '@shared/validation/text';

const text = (max: number) =>
  z
    .string()
    .transform((value) => value.replace(/\r\n?/g, '\n').trim())
    .pipe(z.string().max(max).refine(hasNoNul, 'Invalid text'));
const required = (max: number) => text(max).pipe(z.string().min(1));

/** Yes asks what it is. */
const detailed = z
  .object({ has: z.boolean(), detail: text(300).default('') })
  .refine((value) => !value.has || value.detail !== '', {
    message: 'Tell what it is',
    path: ['detail'],
  })
  .transform((value) => (value.has ? value : { has: false, detail: '' }));

const measure = (key: 'weightKg' | 'heightCm') =>
  z
    .number()
    .min(RANGES[key][0])
    .max(RANGES[key][1])
    .transform((input) => Math.round(input * 10) / 10)
    .nullable()
    .default(null);

export const answersSchema = z
  .object({
    goal: z.enum([
      'WEIGHT_LOSS',
      'MUSCLE',
      'CONDITIONING',
      'HEALTH',
      'REHAB',
      'OTHER',
    ]),
    goalOther: text(200).default(''),
    experience: z.enum(['NONE', 'UNDER_6M', '6M_TO_2Y', 'OVER_2Y']),
    daysPerWeek: z.number().int().min(1).max(7),
    timePerWorkout: z.enum(['UP_TO_30', '30_TO_45', '45_TO_60', 'OVER_60']),
    place: required(300),
    heartCondition: z.boolean(),
    chestPain: z.boolean(),
    dizziness: z.boolean(),
    otherDisease: detailed,
    pain: detailed,
    surgery: detailed,
    medication: detailed,
    onlySupervised: z.boolean(),
    pregnancy: z.enum(['YES', 'NO', 'NOT_APPLICABLE']),
    smoker: z.boolean(),
    weightKg: measure('weightKg'),
    heightCm: measure('heightCm'),
    notes: text(1000).default(''),
  })
  .refine((body) => body.goal !== 'OTHER' || body.goalOther !== '', {
    message: 'Tell the goal',
    path: ['goalOther'],
  });

export const answerSchema = z.object({
  consentVersion: z.string().max(32),
  answers: answersSchema,
});
export type AnswerDto = z.infer<typeof answerSchema>;

const record = z.object({
  id: z.uuid(),
  version: z.string(),
  requestedAt: z.iso.datetime(),
  answeredAt: z.iso.datetime().nullable(),
  answers: z.record(z.string(), z.unknown()).nullable(),
});

export const anamnesesResponse = z.object({
  records: z.array(record).describe('Newest request first.'),
});

export const anamnesisMessageResponse = z.object({
  phoneNumber: z.string(),
  message: z.string().describe('Carries the link: never log it.'),
});
