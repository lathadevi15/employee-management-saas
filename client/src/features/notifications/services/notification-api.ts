
import apiClient from "@/services/api-client";
import type { NotificationsResponse } from "../notification-types";

export async function getNotifications(
  page: number = 1,
  limit: number = 20,
  filter: "all" | "unread" | "read" = "all"
): Promise<NotificationsResponse> {
  const response = await apiClient.get<{
    notifications: NotificationsResponse;
  }>("/notifications", {
    params: {
      page,
      limit,
      filter,
    },
  });

  return response.data.notifications;
}



export async function markNotificationAsRead(
  notificationId: number
): Promise<void> {
  await apiClient.patch(
    `/notifications/${notificationId}/read`
  );
}

export async function markAllNotificationsAsRead(): Promise<void> {
  await apiClient.patch("/notifications/read-all");
}

export async function deleteNotification(
  notificationId: number
): Promise<void> {
  await apiClient.delete(`/notifications/${notificationId}`);
}


