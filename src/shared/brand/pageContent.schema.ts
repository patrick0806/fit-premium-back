import { z } from 'zod';
import {
  crefSchema,
  phoneSchema,
} from '@shared/validation/professional.schema';
import { hasNoNul, isPlainLine, isVisible } from '@shared/validation/text';

/** A single line, such as a title. */
const line = (max: number) =>
  z.string().trim().max(max).refine(isPlainLine, 'Invalid text');
const requiredLine = (max: number) => line(max).refine(isVisible, 'Required');
/** Plain text that keeps its line breaks. Markup is shown as text. */
const paragraph = (max: number) =>
  z.string().trim().max(max).refine(hasNoNul, 'Invalid text');
const optional = <T extends z.ZodType<string>>(schema: T) =>
  schema.default('' as never);
const imageId = z.uuid().nullable().default(null);
const maskedOrEmpty = <T extends z.ZodType<string>>(schema: T) =>
  z.union([z.literal(''), schema]).default('');

export enum OfferPeriod {
  MONTHLY = 'MONTHLY',
  QUARTERLY = 'QUARTERLY',
  SEMIANNUAL = 'SEMIANNUAL',
  YEARLY = 'YEARLY',
  ONE_TIME = 'ONE_TIME',
}

const offerSchema = z.object({
  name: requiredLine(60),
  /** In cents of real. `null` is shown as "Sob consulta". */
  priceCents: z.int().min(0).max(10_000_000).nullable().default(null),
  period: z.enum(OfferPeriod).nullable().default(null),
  description: optional(paragraph(300)),
  items: z.array(requiredLine(100)).max(10).default([]),
  highlighted: z.boolean().default(false),
});

const testimonialSchema = z.object({
  name: requiredLine(80),
  text: paragraph(600).refine(isVisible, 'Required'),
  result: optional(line(100)),
  photoImageId: imageId,
});

/**
 * The only definition of the page content, used to validate the input and to
 * read what is stored: a field added later gets its default, with no migration.
 */
export const pageContentSchema = z.object({
  presentation: z
    .object({
      professionalName: optional(line(100)),
      cref: maskedOrEmpty(crefSchema),
      headline: optional(line(120)),
      description: optional(paragraph(2000)),
      profileImageId: imageId,
      coverImageId: imageId,
    })
    .prefault({}),
  methodology: z
    .object({
      introduction: optional(paragraph(1000)),
      steps: z
        .array(
          z.object({
            title: requiredLine(80),
            description: optional(paragraph(500)),
          }),
        )
        .max(6)
        .default([]),
    })
    .prefault({}),
  specialties: z.array(requiredLine(60)).max(12).default([]),
  offers: z
    .array(offerSchema)
    .max(6)
    .default([])
    .refine(
      (offers) => offers.filter((offer) => offer.highlighted).length <= 1,
      'Only one offer can be highlighted',
    ),
  testimonials: z.array(testimonialSchema).max(12).default([]),
  contact: z
    .object({
      whatsapp: maskedOrEmpty(phoneSchema),
      message: optional(paragraph(500)),
    })
    .prefault({}),
});

export type PageContent = z.infer<typeof pageContentSchema>;
