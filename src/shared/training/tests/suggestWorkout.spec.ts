import { describe, expect, it } from 'vitest';
import { suggestWorkout } from '../suggestWorkout';

const plan = (...ids: string[]) => ({
  id: 'plan',
  workouts: ids.map((id) => ({ id })),
});
const done = (workoutId: string, workoutPosition: number, planId = 'plan') => ({
  planId,
  workoutId,
  workoutPosition,
});

describe('suggestWorkout', () => {
  it('starts at the first workout', () => {
    expect(suggestWorkout(plan('a', 'b', 'c'), null)).toBe('a');
  });

  it('moves to the one after the last completed', () => {
    expect(suggestWorkout(plan('a', 'b', 'c'), done('a', 0))).toBe('b');
  });

  it('follows a choice made outside the suggestion', () => {
    expect(suggestWorkout(plan('a', 'b', 'c', 'd'), done('c', 2))).toBe('d');
  });

  it('goes back to the first after the last', () => {
    expect(suggestWorkout(plan('a', 'b', 'c'), done('c', 2))).toBe('a');
  });

  it('follows the workout where it was moved to', () => {
    expect(suggestWorkout(plan('b', 'a', 'c'), done('a', 0))).toBe('c');
  });

  it('takes the workout now in the place of a removed one', () => {
    expect(suggestWorkout(plan('a', 'c'), done('b', 1))).toBe('c');
  });

  it('takes the first when that place no longer exists', () => {
    expect(suggestWorkout(plan('a', 'b'), done('c', 2))).toBe('a');
  });

  it('restarts in a new plan', () => {
    expect(suggestWorkout(plan('a', 'b'), done('b', 1, 'other'))).toBe('a');
  });

  it('suggests nothing without workouts', () => {
    expect(suggestWorkout(plan(), done('a', 0))).toBeNull();
  });
});
