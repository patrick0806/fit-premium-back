import z from 'zod';

export const PaginatedResponseSchema = <T extends z.ZodTypeAny>(item: T) =>
  z
    .object({
      page: z.number().int().positive().describe('Current page number.'),
      pageSize: z
        .number()
        .int()
        .positive()
        .describe('Number of items requested per page.'),
      totalElements: z
        .number()
        .int()
        .nonnegative()
        .describe('Total number of records matching the query.'),
      totalPages: z
        .number()
        .int()
        .nonnegative()
        .describe('Total number of pages available given `pageSize`.'),
      content: z.array(item).describe('Items for the current page.'),
    })
    .describe('Generic paginated response wrapper.');
