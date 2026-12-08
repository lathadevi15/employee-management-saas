
import apiClient from "@/services/api-client";
import type {
  Notification,
  NotificationsResponse,
} from "../notification-types";



export async function getNotifications(): Promise<Notification[]> {
  const response = await apiClient.get<{
    notifications: NotificationsResponse;
  }>("/notifications");

  return response.data.notifications.notifications;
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


