import { z } from 'zod';
import { NotificationType } from '@shared/repository/notifications.repository';

export const notificationsResponse = z.object({
  unread: z.number().describe('Among the items returned.'),
  items: z.array(
    z.object({
      type: z.enum(NotificationType),
      studentId: z.uuid(),
      studentName: z.string(),
      sessionId: z.uuid().nullable().describe('Of a workout feedback.'),
      at: z.iso.datetime(),
      unread: z.boolean(),
    }),
  ),
});
export type NotificationsDto = z.infer<typeof notificationsResponse>;
