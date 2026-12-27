import type { Measurement } from '@config/database/schema';

/** Field by field: nothing of the rows goes out by accident. */
export const toMeasurement = (row: Measurement) => ({
  id: row.id,
  day: row.day,
  weightKg: row.weightKg,
  heightCm: row.heightCm,
  waistCm: row.waistCm,
  hipCm: row.hipCm,
  chestCm: row.chestCm,
  armCm: row.armCm,
  thighCm: row.thighCm,
  author: row.author,
});
