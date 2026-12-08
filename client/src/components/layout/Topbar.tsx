import { Bell, Search, ChevronDown } from "lucide-react";
import useNotifications from "@/features/notifications/hooks/useNotifications";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import NotificationDropdown from "@/features/notifications/components/NotificationDropdown";
import type { Notification } from "@/features/notifications/notification-types";

export default function Topbar() {
    const [isNotificationOpen, setIsNotificationOpen] = useState(false);

const navigate = useNavigate();

const {
  notifications,
  unreadCount,
  loading,
  markAsRead,
} = useNotifications();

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

  if (!destination) return;

  try {
    const isRead =
      notification.is_read === true ||
      notification.is_read === 1;

    if (!isRead) {
      await markAsRead(notification.id);
    }

    setIsNotificationOpen(false);
    navigate(destination);
  } catch (error) {
    console.error("Failed to open notification:", error);
  }
};

  return (
    <header className="flex h-20 items-center justify-between border-b border-gray-200 bg-white px-8">
      {/* Page title */}
      <div>
        <h1 className="text-xl font-semibold text-gray-900">
          Workspace
        </h1>
        <p className="text-sm text-gray-500">
          Manage your team and work in one place
        </p>
      </div>

      {/* Right section */}
      <div className="flex items-center gap-6">
        {/* Search */}
        <div className="relative">
          <Search
            size={18}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
          />

          <input
            type="text"
            placeholder="Search anything..."
            className="w-64 rounded-lg border border-gray-200 bg-gray-50 py-2 pl-10 pr-4 text-sm outline-none transition focus:border-blue-500 focus:bg-white"
          />
        </div>

        

{/* Notification bell and dropdown */}
<div className="relative">
  <button
    type="button"
    onClick={() => setIsNotificationOpen((previous) => !previous)}
    className="relative rounded-lg p-2 text-gray-600 transition hover:bg-gray-100"
    aria-label={`Notifications, ${unreadCount} unread`}
    aria-expanded={isNotificationOpen}
  >
    <Bell size={21} strokeWidth={1.8} />

    {unreadCount > 0 && (
      <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-semibold text-white ring-2 ring-white">
        {unreadCount > 99 ? "99+" : unreadCount}
      </span>
    )}
  </button>

  {isNotificationOpen && (
   <NotificationDropdown
  notifications={notifications}
  loading={loading}
  onClose={() => setIsNotificationOpen(false)}
  onOpenNotification={handleOpenNotification}
/>
  )}
</div>


        {/* User profile */}
        <button
          type="button"
          className="flex items-center gap-3 border-l border-gray-200 pl-5"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-100 text-sm font-semibold text-blue-700">
            U
          </div>

          <div className="text-left">
            <p className="text-sm font-semibold text-gray-800">
              User
            </p>
            <p className="text-xs text-gray-500">
              Workspace member
            </p>
          </div>

          <ChevronDown size={16} className="text-gray-400" />
        </button>
      </div>
    </header>
  );
}
