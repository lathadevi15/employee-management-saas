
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

/**
 * All supported audit actions in Teammatrix.
 */
export type AuditAction = (typeof AUDIT_ACTIONS)[number];

/**
 * Types of entities that can have audit records.
 */
export type AuditEntityType = "user" | "project" | "task";

/**
 * Represents the changes made to a particular field.
 */
export interface AuditFieldChange {
  old: unknown;
  new: unknown;
}

/**
 * Stores the changed fields in an audit event.
 */
export interface AuditMetadata {
  changes?: Record<string, AuditFieldChange>;
  [key: string]: unknown;
}

/**
 * Input required to create an audit log.
 */
export interface CreateAuditLogInput {
  organizationId: number;
  actorId: number | null;
  action: AuditAction;
  entityType: AuditEntityType;
  entityId: number;
  description: string;
  metadata: AuditMetadata;
}

/**
 * Represents an audit log record returned from the database.
 */
export interface AuditLog {
  id: number;
  organization_id: number;
  actor_id: number | null;
  action: AuditAction;
  entity_type: AuditEntityType;
  entity_id: number;
  description: string;
  metadata: AuditMetadata;
  created_at: Date;
}

export interface AuditLogActor {
  userId: number;
  organizationId: number;
  roleId: number;
}

export interface AuditLogFilterUser {
  id: number;
  name: string;
  email: string;
  role: string;
}

export interface AuditLogListItem extends AuditLog {
  actor_name: string | null;
  actor_email: string | null;
}

export interface AuditLogFilterParams {
  organizationId: number;
  userId?: number;
  action?: AuditAction;
  startDate?: string;
  endDate?: string;
}

export interface AuditLogPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface GetAuditLogsResult {
  auditLogs: AuditLogListItem[];
  pagination: AuditLogPagination;
}
