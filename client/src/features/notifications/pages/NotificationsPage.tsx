
import {
  Bell,
  CheckCircle2,
  ClipboardList,
  FolderPlus,
  RefreshCw,
  Clock,
  Check,
  Trash2,
  Inbox,
} from "lucide-react";
import { useNavigate } from "react-router-dom";

import useNotifications from "../hooks/useNotifications";
import type { Notification } from "../notification-types";

import { useState } from "react";



function getNotificationIcon(type: Notification["type"]) {
  switch (type) {
    case "task_assigned":
    case "task_reassigned":
      return ClipboardList;

    case "task_completed":
      return CheckCircle2;

    case "task_status_updated":
      return RefreshCw;

    case "project_invitation":
    case "project_updated":
      return FolderPlus;

    default:
      return Bell;
  }
}

function formatNotificationTime(date: string) {
  const notificationDate = new Date(date);

  if (Number.isNaN(notificationDate.getTime())) {
    return "Recently";
  }

  return notificationDate.toLocaleString();
}

export default function NotificationsPage() {
  const {
  notifications,
  unreadCount,
  loading,
  error,
  markAsRead,
  markAllAsRead,
  removeNotification,
  pagination,
  filter,
  setFilter,
  setCurrentPage,
} = useNotifications();

  const navigate = useNavigate();

const handleOpenNotification = async (
  notification: Notification
) => {
  let destination: string | null = null;

  if (
    notification.entity_type === "task" &&
    notification.entity_id !== null
  ) {
    destination = `/tasks/${notification.entity_id}`;
  }

  if (
    notification.entity_type === "project" &&
    notification.entity_id !== null
  ) {
    destination = `/projects/${notification.entity_id}`;
  }

  // No destination available for this notification.
  if (!destination) return;

  try {
    setActionError(null);

    const isRead =
      notification.is_read === true ||
      notification.is_read === 1;

    if (!isRead) {
      await markAsRead(notification.id);
    }

    navigate(destination);
  } catch {
    setActionError(
      "Unable to open notification. Please try again."
    );
  }
};

  

  const [actionError, setActionError] = useState<string | null>(null);

  

  const handleMarkAsRead = async (id: number) => {
    try {
      setActionError(null);
      await markAsRead(id);
    } catch {
      setActionError("Failed to mark notification as read.");
    }
  };

  const handleMarkAllAsRead = async () => {
    try {
      setActionError(null);
      await markAllAsRead();
    } catch {
      setActionError("Failed to mark all notifications as read.");
    }
  };

  const handleDelete = async (id: number) => {
    try {
      setActionError(null);
      await removeNotification(id);
    } catch {
      setActionError("Failed to delete notification.");
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6">

      {/* Page heading */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Notifications
          </h1>

          <p className="mt-1 text-sm text-gray-500">
            Stay updated with your tasks and projects.
          </p>
        </div>

        <button
          type="button"
          onClick={handleMarkAllAsRead}
          disabled={unreadCount === 0 || loading}
          className="flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Check size={16} />
          Mark all as read
        </button>
      </div>

      {/* Summary */}
      <div className="rounded-xl border border-gray-200 bg-white p-5">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
            <Bell size={21} />
          </div>

          <div>
            <p className="text-2xl font-bold text-gray-900">
              {unreadCount}
            </p>
            <p className="text-sm text-gray-500">
              Unread notifications
            </p>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex gap-2 border-b border-gray-200">
        {(
          [
            { label: "All", value: "all" },
            { label: "Unread", value: "unread" },
            { label: "Read", value: "read" },
          ] as const
        ).map((item) => (
          <button
            key={item.value}
            type="button"
            onClick={() => setFilter(item.value)}
            className={`border-b-2 px-4 py-3 text-sm font-medium transition ${
              filter === item.value
                ? "border-blue-600 text-blue-700"
                : "border-transparent text-gray-500 hover:text-gray-800"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Error messages */}
      {(error || actionError) && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {actionError || error}
        </div>
      )}

      {/* Notification list */}
      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">

        {loading ? (
          <div className="p-12 text-center text-sm text-gray-500">
            Loading notifications...
          </div>
        ) : notifications.length === 0 ? (
          <div className="flex flex-col items-center gap-3 p-12 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-gray-100 text-gray-400">
              <Inbox size={26} />
            </div>

            <h3 className="font-semibold text-gray-800">
              No notifications found
            </h3>

            <p className="text-sm text-gray-500">
              There are no notifications in this category.
            </p>
          </div>
        ) : (
          notifications.map((notification) => {
            const Icon = getNotificationIcon(notification.type);

            const isRead =
              notification.is_read === true ||
              notification.is_read === 1;

            return (
              <div
                key={notification.id}
                className={`flex flex-wrap items-start gap-4 border-b border-gray-100 p-5 transition hover:bg-gray-50 ${
                  !isRead ? "bg-blue-50/40" : "bg-white"
                }`}
              >
                {/* Icon */}
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-blue-100 text-blue-700">
                  <Icon size={20} />
                </div>

                {/* Content */}
               <button
     type="button"
     onClick={() => handleOpenNotification(notification)}
     disabled={
       notification.entity_id === null ||
     notification.entity_type === null
     }
     className="min-w-0 flex-1 cursor-pointer text-left disabled:cursor-default"
      >
                    
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-semibold text-gray-900">
                      {notification.title}
                    </h3>

                    {!isRead && (
                      <span className="h-2 w-2 rounded-full bg-blue-600" />
                    )}
                  </div>

                  <p className="mt-1 text-sm leading-6 text-gray-600">
                    {notification.message}
                  </p>

                  <div className="mt-3 flex items-center gap-1 text-xs text-gray-400">
                    <Clock size={13} />
                    {formatNotificationTime(notification.created_at)}
                  </div>
              </button>

                {/* Actions */}
                <div className="flex shrink-0 items-center gap-2">
                  {!isRead && (
                    <button
                      type="button"
                      onClick={() => handleMarkAsRead(notification.id)}
                      title="Mark as read"
                      aria-label="Mark notification as read"
                      className="rounded-lg p-2 text-gray-500 transition hover:bg-blue-50 hover:text-blue-700"
                    >
                      <Check size={18} />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => handleDelete(notification.id)}
                    title="Delete notification"
                    aria-label="Delete notification"
                    className="rounded-lg p-2 text-gray-500 transition hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 size={18} />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
{pagination.totalPages > 0 && (
  <div className="flex flex-wrap items-center justify-between gap-4">
    <p className="text-sm text-gray-500">
      Showing{" "}
      {(pagination.page - 1) * pagination.limit + 1}
      {" – "}
      {Math.min(
        pagination.page * pagination.limit,
        pagination.total
      )}
      {" of "}
      {pagination.total} notifications
    </p>

    <div className="flex items-center gap-3">
      <button
        type="button"
        onClick={() => setCurrentPage(pagination.page - 1)}
        disabled={pagination.page <= 1 || loading}
        className="rounded-lg border border-gray-200 px-3 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
      >
        Previous
      </button>

      <span className="text-sm text-gray-600">
        Page {pagination.page} of {pagination.totalPages}
      </span>

      <button
        type="button"
        onClick={() => setCurrentPage(pagination.page + 1)}
        disabled={
          pagination.page >= pagination.totalPages || loading
        }
        className="rounded-lg border border-gray-200 px-3 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
      >
        Next
      </button>
    </div>
  </div>
)}
    </div>
  );
}
