
export type NotificationType =
  | "task_assigned"
  | "task_reassigned"
  | "task_status_updated"
  | "task_completed"
  | "project_invitation"
  | "project_updated";

export type NotificationEntityType =
  | "task"
  | "project"
  | null;

export interface Notification {
  id: number;
  organization_id: number;
  user_id: number;
  actor_id: number | null;
  type: NotificationType;
  title: string;
  message: string;
  entity_type: NotificationEntityType;
  entity_id: number | null;
  is_read: boolean | 0 | 1;
  read_at: string | null;
  created_at: string;
}


export interface NotificationsResponse {
  notifications: Notification[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  unreadCount: number;
}

