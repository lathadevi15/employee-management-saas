export const AUDIT_ACTIONS = [
  "user.created",
  "user.updated",
  "user.deactivated",
  "user.role_changed",
  "project.created",
  "project.updated",
  "task.created",
  "task.status_changed",
  "project.member_added",
] as const;

export type AuditAction = (typeof AUDIT_ACTIONS)[number];

export type AuditEntityType = "user" | "project" | "task";

export interface AuditFieldChange {
  old: unknown;
  new: unknown;
}

export interface AuditMetadata {
  changes?: Record<string, AuditFieldChange>;
  [key: string]: unknown;
}

export interface AuditLogActor {
  actor_id: number | null;
  actor_name: string | null;
  actor_email: string | null;
}

export interface AuditLog extends AuditLogActor {
  id: number;
  organization_id: number;
  action: AuditAction;
  entity_type: AuditEntityType;
  entity_id: number;
  description: string;
  metadata: AuditMetadata;
  created_at: string;
}

export interface AuditLogPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface AuditLogsResponse {
  auditLogs: AuditLog[];
  pagination: AuditLogPagination;
}

export interface AuditLogUserOption {
  id: number;
  name: string;
  email: string;
  role: string;
}

export interface GetAuditLogsParams {
  page?: number;
  limit?: number;
  userId?: number;
  action?: AuditAction;
  startDate?: string;
  endDate?: string;
}
