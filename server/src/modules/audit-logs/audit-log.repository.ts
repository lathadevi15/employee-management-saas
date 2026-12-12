
import {
  PoolConnection,
  ResultSetHeader,
} from "mysql2/promise";

import { CreateAuditLogInput } from "./audit-log.types";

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
