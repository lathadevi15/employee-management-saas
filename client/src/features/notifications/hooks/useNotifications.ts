
import { useCallback, useEffect, useState } from "react";
import {
  getNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  deleteNotification,
} from "../services/notification-api";

import type { Notification } from "../notification-types";

export default function useNotifications() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Fetch notifications
  const fetchNotifications = useCallback(async () => {
    try {
      setError(null);

      const data = await getNotifications();

      setNotifications(data);
    } catch (err) {
      console.error("Failed to fetch notifications:", err);
      setError("Unable to load notifications");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  // Mark one notification as read
  const markAsRead = async (notificationId: number) => {
    await markNotificationAsRead(notificationId);

    setNotifications((previous) =>
      previous.map((notification) =>
        notification.id === notificationId
          ? {
              ...notification,
              is_read: true,
              read_at: new Date().toISOString(),
            }
          : notification
      )
    );
  };

  // Mark all notifications as read
  const markAllAsRead = async () => {
    await markAllNotificationsAsRead();

    setNotifications((previous) =>
      previous.map((notification) => ({
        ...notification,
        is_read: true,
        read_at: notification.read_at ?? new Date().toISOString(),
      }))
    );
  };

  // Delete one notification
  const removeNotification = async (notificationId: number) => {
    await deleteNotification(notificationId);

    setNotifications((previous) =>
      previous.filter(
        (notification) => notification.id !== notificationId
      )
    );
  };

  // Calculate unread notifications
  const unreadCount = notifications.filter(
    (notification) =>
      notification.is_read === false || notification.is_read === 0
  ).length;

  return {
    notifications,
    unreadCount,
    loading,
    error,
    markAsRead,
    markAllAsRead,
    removeNotification,
    refreshNotifications: fetchNotifications,
  };
}
