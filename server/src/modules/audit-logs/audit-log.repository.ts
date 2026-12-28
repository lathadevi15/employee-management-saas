
import {
  PoolConnection,
  ResultSetHeader,
  RowDataPacket,
} from "mysql2/promise";

import {
  AuditLogFilterParams,
  AuditLogFilterUser,
  AuditLogListItem,
  AuditMetadata,
  CreateAuditLogInput,
} from "./audit-log.types.js";

interface AuditLogDbRow extends AuditLogListItem, RowDataPacket {}

interface AuditLogUserDbRow extends AuditLogFilterUser, RowDataPacket {}

interface AuditLogCountRow extends RowDataPacket {
  total: number;
}

/**
 * Builds parameterized WHERE conditions shared by list and count queries.
 */
function buildAuditLogWhereClause(filters: AuditLogFilterParams): {
  whereSql: string;
  params: Array<string | number>;
} {
  const conditions: string[] = ["al.organization_id = ?"];
  const params: Array<string | number> = [filters.organizationId];

  if (filters.userId !== undefined) {
    conditions.push("al.actor_id = ?");
    params.push(filters.userId);
  }

  if (filters.action !== undefined) {
    conditions.push("al.action = ?");
    params.push(filters.action);
  }

  if (filters.startDate !== undefined) {
    conditions.push("al.created_at >= ?");
    params.push(`${filters.startDate} 00:00:00`);
  }

  if (filters.endDate !== undefined) {
    conditions.push("al.created_at < DATE_ADD(?, INTERVAL 1 DAY)");
    params.push(`${filters.endDate} 00:00:00`);
  }

  return {
    whereSql: conditions.join(" AND "),
    params,
  };
}

// Create an audit log record.
export async function createAuditLog(
  connection: PoolConnection,
  data: CreateAuditLogInput
): Promise<number> {
  const [result] = await connection.execute<ResultSetHeader>(
    `INSERT INTO audit_logs (
      organization_id,
      actor_id,
      action,
      entity_type,
      entity_id,
      description,
      metadata
    )
    VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      data.organizationId,
      data.actorId,
      data.action,
      data.entityType,
      data.entityId,
      data.description,
      JSON.stringify(data.metadata),
    ]
  );

  return result.insertId;
}

// Fetch paginated and filtered audit logs for an organization.
export async function findAuditLogs(
  connection: PoolConnection,
  filters: AuditLogFilterParams,
  limit: number,
  offset: number
): Promise<AuditLogListItem[]> {
  const { whereSql, params } = buildAuditLogWhereClause(filters);

  const [rows] = await connection.execute<AuditLogDbRow[]>(
    `SELECT
       al.id,
       al.organization_id,
       al.actor_id,
       actor.name AS actor_name,
       actor.email AS actor_email,
       al.action,
       al.entity_type,
       al.entity_id,
       al.description,
       al.metadata,
       al.created_at
     FROM audit_logs al
     LEFT JOIN users actor
       ON actor.id = al.actor_id
      AND actor.organization_id = al.organization_id
     WHERE ${whereSql}
     ORDER BY al.created_at DESC, al.id DESC
     LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );

  return rows.map((row) => ({
    id: row.id,
    organization_id: row.organization_id,
    actor_id: row.actor_id,
    actor_name: row.actor_name ?? null,
    actor_email: row.actor_email ?? null,
    action: row.action,
    entity_type: row.entity_type,
    entity_id: row.entity_id,
    description: row.description,
    metadata:
      typeof row.metadata === "string"
        ? (JSON.parse(row.metadata) as AuditMetadata)
        : row.metadata,
    created_at: row.created_at,
  }));
}

// Count total matching audit logs using the exact same filter conditions.
export async function countAuditLogs(
  connection: PoolConnection,
  filters: AuditLogFilterParams
): Promise<number> {
  const { whereSql, params } = buildAuditLogWhereClause(filters);

  const [rows] = await connection.execute<AuditLogCountRow[]>(
    `SELECT COUNT(*) AS total
     FROM audit_logs al
     WHERE ${whereSql}`,
    params
  );

  return Number(rows[0]?.total ?? 0);
}

// Fetch organization users for audit-log actor filtering.
export async function findAuditLogUsersByOrganization(
  connection: PoolConnection,
  organizationId: number
): Promise<AuditLogFilterUser[]> {
  const [rows] = await connection.execute<AuditLogUserDbRow[]>(
    `SELECT
       u.id,
       u.name,
       u.email,
       r.name AS role
     FROM users u
     INNER JOIN roles r ON r.id = u.role_id
     WHERE u.organization_id = ?
     ORDER BY u.name ASC, u.id ASC`,
    [organizationId]
  );

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
  }));
}
