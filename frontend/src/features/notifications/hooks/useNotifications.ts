import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import type {
  NotificationQuery,
} from "../schemas/notification.schemas";

import {
  getNotifications,
  getUnreadCount,
  markNotificationRead,
  markAllNotificationsRead,
} from "../services/notification.service";

export const notificationKeys = {
  root: ["notifications"] as const,

  user: (userId: string) =>
    ["notifications", userId] as const,

  history: (
    userId: string,
    params: NotificationQuery,
  ) =>
    ["notifications", userId, "history", params] as const,

  unread: (userId: string) =>
    ["notifications", userId, "unread"] as const,
};

export function useNotifications(
  userId: string,
  params: NotificationQuery = {},
) {
  return useQuery({
    queryKey: notificationKeys.history(userId, params),

    queryFn: ({ signal }) =>
      getNotifications(params, signal),

    enabled: Boolean(userId),
    staleTime: 0,
    refetchInterval: 15000,
    refetchIntervalInBackground: false,
  });
}

export function useUnreadCount(userId: string) {
  return useQuery({
    queryKey: notificationKeys.unread(userId),

    queryFn: ({ signal }) =>
      getUnreadCount(signal),

    enabled: Boolean(userId),
    staleTime: 0,
    refetchInterval: 15000,
    refetchIntervalInBackground: false,
  });
}

export function useMarkNotificationRead(
  userId: string,
) {
  const client = useQueryClient();

  return useMutation({
    mutationFn: markNotificationRead,
    retry: false,

    onSettled: () => {
      void client.invalidateQueries({
        queryKey: notificationKeys.user(userId),
      });
    },
  });
}

export function useMarkAllNotificationsRead(
  userId: string,
) {
  const client = useQueryClient();

  return useMutation({
    mutationFn: markAllNotificationsRead,
    retry: false,

    onSettled: () => {
      void client.invalidateQueries({
        queryKey: notificationKeys.user(userId),
      });
    },
  });
}
