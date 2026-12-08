
import {
  Bell,
  CheckCircle2,
  ClipboardList,
  FolderPlus,
  RefreshCw,
  Clock,
} from "lucide-react";
import { Link } from "react-router-dom";
import type { Notification } from "../notification-types";

interface NotificationDropdownProps {
  notifications: Notification[];
  loading: boolean;
  onClose: () => void;
  onOpenNotification: (notification: Notification) => void;
}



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

export default function NotificationDropdown({
  notifications,
  loading,
  onClose,
  onOpenNotification,
}: NotificationDropdownProps) {
  const recentNotifications = notifications.slice(0, 5);

  return (
    <div className="absolute right-0 top-12 z-50 w-96 overflow-hidden rounded-xl border border-gray-200 bg-white shadow-xl">

      {/* Header */}
      <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
        <div>
          <h3 className="font-semibold text-gray-900">
            Notifications
          </h3>
          <p className="text-xs text-gray-500">
            Your recent activity
          </p>
        </div>
      </div>

      {/* Notification list */}
      <div className="max-h-96 overflow-y-auto">

        {loading ? (
          <div className="p-8 text-center text-sm text-gray-500">
            Loading notifications...
          </div>
        ) : recentNotifications.length === 0 ? (
          <div className="flex flex-col items-center gap-2 p-8 text-center">
            <Bell size={28} className="text-gray-300" />
            <p className="text-sm font-medium text-gray-700">
              No notifications yet
            </p>
            <p className="text-xs text-gray-500">
              You're all caught up!
            </p>
          </div>
        ) : (
          recentNotifications.map((notification) => {
            const Icon = getNotificationIcon(notification.type);

            const isRead =
              notification.is_read === true ||
              notification.is_read === 1;

            return (
              <div
                key={notification.id}
                className={`flex gap-3 border-b border-gray-100 px-5 py-4 transition hover:bg-gray-50 ${
                  !isRead ? "bg-blue-50/50" : ""
                }`}
              >
                {/* Icon */}
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-100 text-blue-700">
                  <Icon size={19} />
                </div>

                {/* Content */}
               {/* Content */}
<button
  type="button"
  onClick={() => onOpenNotification(notification)}
  disabled={
    notification.entity_id === null ||
    notification.entity_type === null
  }
  className="min-w-0 flex-1 cursor-pointer text-left disabled:cursor-default"
>
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-semibold text-gray-800">
                      {notification.title}
                    </p>

                    {!isRead && (
                      <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-blue-600" />
                    )}
                  </div>

                  <p className="mt-1 text-xs leading-5 text-gray-600">
                    {notification.message}
                  </p>

                  <div className="mt-2 flex items-center gap-1 text-xs text-gray-400">
                    <Clock size={12} />
                    {formatNotificationTime(notification.created_at)}
                  </div>
              </button>
              </div>
            );
          })
        )}
      </div>

      {/* Footer */}
      <div className="border-t border-gray-100 p-3">
        <Link
          to="/notifications"
          onClick={onClose}
          className="block rounded-lg py-2 text-center text-sm font-semibold text-blue-700 transition hover:bg-blue-50"
        >
          View all notifications
        </Link>
      </div>
    </div>
  );
}
