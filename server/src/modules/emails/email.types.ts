
export interface BaseEmailData {
  organizationName: string;
  recipientName: string;
  appUrl: string;
  logoUrl: string;
}

// Task assigned email
export interface TaskAssignedEmailData extends BaseEmailData {
  taskTitle: string;
  projectName: string | null;
  priority: string;
  dueDate: string | null;
  assignedBy: string;
  taskUrl: string;
}

// Task reassigned email
export interface TaskReassignedEmailData extends BaseEmailData {
  taskTitle: string;
  projectName: string | null;
  priority: string;
  dueDate: string | null;
  assignedBy: string;
  taskUrl: string;
}

// Task completed email
export interface TaskCompletedEmailData extends BaseEmailData {
  taskTitle: string;
  projectName: string | null;
  completedBy: string;
  taskUrl: string;
}

// Project invitation email
export interface ProjectInvitationEmailData extends BaseEmailData {
  projectName: string;
  invitedBy: string;
  projectUrl: string;
}

// Email event types
export type EmailType =
  | "task_assigned"
  | "task_reassigned"
  | "task_completed"
  | "project_invitation";
