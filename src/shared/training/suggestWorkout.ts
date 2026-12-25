export interface LastCompletedSession {
  planId: string;
  workoutId: string;
  workoutPosition: number;
}

/**
 * The workout after the last one completed in this plan. `null` only for a
 * plan without workouts.
 */
export function suggestWorkout(
  plan: { id: string; workouts: { id: string }[] },
  last: LastCompletedSession | null,
): string | null {
  const { workouts } = plan;
  const first = workouts[0]?.id ?? null;
  if (!last || last.planId !== plan.id || !workouts.length) return first;
  const index = workouts.findIndex((workout) => workout.id === last.workoutId);
  if (index >= 0) return workouts[(index + 1) % workouts.length].id;
  // Removed from the plan: whatever took its place.
  return workouts[last.workoutPosition]?.id ?? first;
}
