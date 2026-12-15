import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { notificationApi } from "@/lib/mentorship-program-api";

export const notificationKeys = {
  all: ["notifications"] as const,

  list: (page: number, size: number) =>
    [...notificationKeys.all, "list", page, size] as const,

  unreadCount: () => [...notificationKeys.all, "unread-count"] as const,
};

export function useNotifications(page = 0, size = 20) {
  return useQuery({
    queryKey: notificationKeys.list(page, size),
    queryFn: () => notificationApi.getAll(page, size),
  });
}

export function useUnreadNotificationCount() {
  return useQuery({
    queryKey: notificationKeys.unreadCount(),
    queryFn: notificationApi.getUnreadCount,
    refetchInterval: 60_000,
  });
}

export function useMarkNotificationAsRead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (notificationId: number) =>
      notificationApi.markAsRead(notificationId),

    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: notificationKeys.all,
      });
    },
  });
}

export function useMarkAllNotificationsAsRead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: notificationApi.markAllAsRead,

    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: notificationKeys.all,
      });
    },
  });
}
