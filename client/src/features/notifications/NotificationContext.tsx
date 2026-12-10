import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

import {
  getNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  deleteNotification,
} from "./services/notification-api";

import type {
  Notification,
  NotificationsResponse,
} from "./notification-types";
import { useAuth } from "@/features/auth/AuthContext";
export type NotificationFilter = "all" | "unread" | "read";

interface NotificationContextType {
  notifications: Notification[];
  unreadCount: number;
  loading: boolean;
  error: string | null;
  markAsRead: (notificationId: number) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  removeNotification: (notificationId: number) => Promise<void>;
  refreshNotifications: () => Promise<void>;
  pagination: NotificationsResponse["pagination"];
  filter: NotificationFilter;
setFilter: (filter: NotificationFilter) => void;
setCurrentPage: (page: number) => void;
  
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
  const [pagination, setPagination] = useState<
  NotificationsResponse["pagination"]
>({
  page: 1,
  limit: 20,
  total: 0,
  totalPages: 0,
});

const [unreadCount, setUnreadCount] = useState(0);
const [filter, setFilterState] = useState<NotificationFilter>("all");

const [currentPage, setCurrentPage] = useState(1);
const setFilter = (newFilter: NotificationFilter) => {
  setFilterState(newFilter);
  setCurrentPage(1);
};
const isFetchingRef = useRef(false);
  const fetchNotifications = useCallback(
  async (silent = false) => {
    if (isFetchingRef.current) return;

    isFetchingRef.current = true;

    try {
      setError(null);

      if (!silent) {
        setLoading(true);
      }

      const data: NotificationsResponse = await getNotifications(
        currentPage,
        pagination.limit,
        filter
      );

      setNotifications(data.notifications);
      setPagination(data.pagination);
      setUnreadCount(data.unreadCount);
    } catch (err) {
      console.error("Failed to fetch notifications:", err);

      if (!silent) {
        setError("Unable to load notifications");
      }
    } finally {
      isFetchingRef.current = false;

      if (!silent) {
        setLoading(false);
      }
    }
  },
  [currentPage, pagination.limit, filter]
);
useEffect(() => {
  if (loadingUser) return;

  if (!isAuthenticated) {
    setNotifications([]);
    setUnreadCount(0);
    setPagination({
      page: 1,
      limit: 20,
      total: 0,
      totalPages: 0,
    });
    setCurrentPage(1);
    setFilterState("all");
    setLoading(false);
    setError(null);
    return;
  }

  setLoading(true);
  fetchNotifications();
}, [isAuthenticated, loadingUser, fetchNotifications]);

useEffect(() => {
  if (!isAuthenticated || loadingUser) return;

  const intervalId = window.setInterval(() => {
    if (document.visibilityState === "visible") {
      void fetchNotifications(true);
    }
  }, 10000);

  return () => {
    window.clearInterval(intervalId);
  };
}, [isAuthenticated, loadingUser, fetchNotifications]);

  const markAsRead = async (notificationId: number) => {
  const target = notifications.find(
    (notification) => notification.id === notificationId
  );

  // Avoid unnecessary API requests if already read.
  if (
    !target ||
    target.is_read === true ||
    target.is_read === 1
  ) {
    return;
  }

  await markNotificationAsRead(notificationId);

  // Update notification state immediately.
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

  // Update the shared unread count immediately.
  setUnreadCount((previous) => Math.max(0, previous - 1));
};

 const markAllAsRead = async () => {
  await markAllNotificationsAsRead();

  setUnreadCount(0);

  setNotifications((previous) =>
    previous.map((notification) => ({
      ...notification,
      is_read: true,
      read_at: notification.read_at ?? new Date().toISOString(),
    }))
  );
};
const removeNotification = async (notificationId: number) => {
  const target = notifications.find(
    (notification) => notification.id === notificationId
  );

  await deleteNotification(notificationId);

  if (
    target &&
    (target.is_read === false || target.is_read === 0)
  ) {
    setUnreadCount((previous) => Math.max(0, previous - 1));
  }

  setNotifications((previous) =>
    previous.filter(
      (notification) => notification.id !== notificationId
    )
  );

  setPagination((previous) => ({
    ...previous,
    total: Math.max(0, previous.total - 1),
  }));
};

  return (
    <NotificationContext.Provider
value={{
  notifications,
  unreadCount,
  pagination,
  loading,
  error,
  markAsRead,
  markAllAsRead,
  removeNotification,
  refreshNotifications: fetchNotifications,
  filter,
setFilter,
setCurrentPage,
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
