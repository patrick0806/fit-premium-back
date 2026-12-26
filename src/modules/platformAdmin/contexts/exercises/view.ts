import type { Exercise } from '@config/database/schema';

/** What the audit keeps of a global exercise. Never an address of its file. */
export const snapshot = (exercise: Partial<Exercise>) => ({
  exerciseId: exercise.id,
  name: exercise.name,
  muscleGroup: exercise.muscleGroup,
  category: exercise.category,
  instructions: exercise.instructions,
  videoUrl: exercise.videoUrl,
  mediaId: exercise.mediaId,
});
