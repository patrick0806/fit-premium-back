import { describe, expect, it } from 'vitest';
import { feedbackSchema } from '../feedback.schema';

describe('feedbackSchema', () => {
  it('takes the effort, the comment or both', () => {
    expect(feedbackSchema.parse({ effort: 1 })).toEqual({
      effort: 1,
      comment: null,
    });
    expect(feedbackSchema.parse({ comment: '  Bom  ' })).toEqual({
      effort: null,
      comment: 'Bom',
    });
  });

  it.each([
    {},
    { comment: '   ' },
    { effort: 0 },
    { effort: 6 },
    { effort: 2.5 },
    { comment: 'a'.repeat(501) },
  ])('refuses %o', (body) => {
    expect(feedbackSchema.safeParse(body).success).toBe(false);
  });
});
