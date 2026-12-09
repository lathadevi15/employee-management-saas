
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";

import {
  getNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  deleteNotification,
} from "./services/notification-api";

import type { Notification } from "./notification-types";
import { useAuth } from "@/features/auth/AuthContext";

interface NotificationContextType {
  notifications: Notification[];
  unreadCount: number;
  loading: boolean;
  error: string | null;
  markAsRead: (notificationId: number) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  removeNotification: (notificationId: number) => Promise<void>;
  refreshNotifications: () => Promise<void>;
}

const NotificationContext =
  createContext<NotificationContextType | undefined>(undefined);

export function NotificationProvider({
  children,
}: {
  children: React.ReactNode;
}) {
    const { isAuthenticated, loadingUser } = useAuth();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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
  if (loadingUser) return;

  if (!isAuthenticated) {
    setNotifications([]);
    setLoading(false);
    setError(null);
    return;
  }

  setLoading(true);
  fetchNotifications();
}, [isAuthenticated, loadingUser, fetchNotifications]);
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

  const removeNotification = async (notificationId: number) => {
    await deleteNotification(notificationId);

    setNotifications((previous) =>
      previous.filter(
        (notification) => notification.id !== notificationId
      )
    );
  };

  const unreadCount = notifications.filter(
    (notification) =>
      notification.is_read === false || notification.is_read === 0
  ).length;

  return (
    <NotificationContext.Provider
      value={{
        notifications,
        unreadCount,
        loading,
        error,
        markAsRead,
        markAllAsRead,
        removeNotification,
        refreshNotifications: fetchNotifications,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotificationContext() {
  const context = useContext(NotificationContext);

  if (!context) {
    throw new Error(
      "useNotificationContext must be used within NotificationProvider"
    );
  }

  return context;
}
