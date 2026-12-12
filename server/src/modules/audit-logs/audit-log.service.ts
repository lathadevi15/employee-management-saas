import { PoolConnection } from "mysql2/promise";

import { createAuditLog } from "./audit-log.repository.js";
import { CreateAuditLogInput } from "./audit-log.types.js";

// Create an audit log record.
export async function createAuditLogService(
  connection: PoolConnection,
  input: CreateAuditLogInput
): Promise<number> {
  return await createAuditLog(connection, input);
}