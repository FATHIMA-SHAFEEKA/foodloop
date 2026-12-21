import { apiClient } from "../../../services/api-client";

import {
  notificationHistorySchema,
  unreadCountSchema,
  markReadSchema,
  markAllReadSchema,
  type NotificationQuery,
} from "../schemas/notification.schemas";

export async function getNotifications(
  params: NotificationQuery = {},
  signal?: AbortSignal,
) {
  const response = await apiClient.get(
    "/notifications",
    { params, signal },
  );

  return notificationHistorySchema.parse(response.data);
}

export async function getUnreadCount(
  signal?: AbortSignal,
) {
  const response = await apiClient.get(
    "/notifications/unread-count",
    { signal },
  );

  return unreadCountSchema.parse(response.data).data;
}

export async function markNotificationRead(
  id: string,
) {
  const response = await apiClient.patch(
    `/notifications/${encodeURIComponent(id)}/read`,
    {},
  );

  return markReadSchema.parse(response.data).data;
}

export async function markAllNotificationsRead() {
  const response = await apiClient.patch(
    "/notifications/read-all",
    {},
  );

  return markAllReadSchema.parse(response.data).data;
}
