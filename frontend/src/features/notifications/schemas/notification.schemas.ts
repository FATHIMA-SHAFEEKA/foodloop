import { z } from "zod";

const dateTime = z.iso.datetime({ offset: true });

export const notificationSchema = z.object({
  id: z.uuid(),
  type: z.string(),
  title: z.string(),
  message: z.string(),
  entityType: z.string().nullable(),
  entityId: z.string().nullable(),
  readAt: dateTime.nullable(),
  createdAt: dateTime,
});

export const notificationHistorySchema = z.object({
  success: z.literal(true),

  data: z.array(notificationSchema),

  meta: z.object({
    page: z.number().int().positive(),
    limit: z.number().int().positive(),
    total: z.number().int().nonnegative(),
    totalPages: z.number().int().nonnegative(),
  }),
});

export const unreadCountSchema = z.object({
  success: z.literal(true),

  data: z.object({
    unreadCount: z.number().int().nonnegative(),
  }),
});

export const markReadSchema = z.object({
  success: z.literal(true),
  data: notificationSchema,
});

export const markAllReadSchema = z.object({
  success: z.literal(true),

  data: z.object({
    updatedCount: z.number().int().nonnegative(),
  }),
});

export type Notification = z.infer<
  typeof notificationSchema
>;

export type NotificationFilter =
  | "all"
  | "unread"
  | "read";

export type NotificationQuery = {
  page?: number;
  limit?: number;
  status?: NotificationFilter;
};
