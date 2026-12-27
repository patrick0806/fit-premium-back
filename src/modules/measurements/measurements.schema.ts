import { z } from 'zod';
import { MeasurementAuthor } from '@config/database/schema';
import { sessionDay } from '@shared/training/sessionDay';

/** Wide on purpose: they only catch a typing mistake. */
export const RANGES = {
  weightKg: [20, 400],
  heightCm: [80, 250],
  waistCm: [30, 250],
  hipCm: [30, 250],
  chestCm: [30, 250],
  armCm: [10, 100],
  thighCm: [20, 150],
} as const;
export type MeasureKey = keyof typeof RANGES;
export const MEASURES = Object.keys(RANGES) as MeasureKey[];

const value = (key: MeasureKey) =>
  z
    .number()
    .min(RANGES[key][0])
    .max(RANGES[key][1])
    .transform((input) => Math.round(input * 10) / 10)
    .nullable()
    .default(null);

export const measurementSchema = z
  .object({
    day: z.iso
      .date()
      .refine((day) => day >= '1900-01-01' && day <= sessionDay(new Date()), {
        message: 'The day cannot be in the future',
      }),
    weightKg: value('weightKg'),
    heightCm: value('heightCm'),
    waistCm: value('waistCm'),
    hipCm: value('hipCm'),
    chestCm: value('chestCm'),
    armCm: value('armCm'),
    thighCm: value('thighCm'),
  })
  .refine((body) => MEASURES.some((key) => body[key] !== null), {
    message: 'Inform at least one measure',
    path: ['weightKg'],
  });
export type MeasurementDto = z.infer<typeof measurementSchema>;

export const consentSchema = z.object({ version: z.string().max(32) });
export type ConsentDto = z.infer<typeof consentSchema>;

const measurement = z.object({
  id: z.uuid(),
  day: z.iso.date(),
  weightKg: z.number().nullable(),
  heightCm: z.number().nullable(),
  waistCm: z.number().nullable(),
  hipCm: z.number().nullable(),
  chestCm: z.number().nullable(),
  armCm: z.number().nullable(),
  thighCm: z.number().nullable(),
  author: z.enum(MeasurementAuthor),
});

export const measurementResponse = measurement;
export const measurementsResponse = z.object({
  consent: z
    .object({ version: z.string(), acceptedAt: z.iso.datetime() })
    .nullable()
    .describe('`null`: nothing can be recorded.'),
  records: z.array(measurement).describe('Newest first.'),
});
