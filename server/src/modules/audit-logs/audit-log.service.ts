import { PoolConnection } from "mysql2/promise";
import { db } from "../../config/database.js";

import {
  countAuditLogs,
  createAuditLog,
  findAuditLogs,
  findAuditLogUsersByOrganization,
} from "./audit-log.repository.js";
import { getAuditLogsSchema } from "./audit-log.schema.js";
import {
  AuditLogActor,
  AuditLogFilterUser,
  CreateAuditLogInput,
  GetAuditLogsResult,
} from "./audit-log.types.js";

const ORGANIZATION_ADMIN_ROLE_ID = 2;

// Create an audit log record.
export async function createAuditLogService(
  connection: PoolConnection,
  input: CreateAuditLogInput
): Promise<number> {
  return await createAuditLog(connection, input);
}

// Retrieve paginated, filtered audit logs for an organization admin.
export async function getAuditLogsService(
  actor: AuditLogActor,
  query: unknown
): Promise<GetAuditLogsResult> {
  if (actor.roleId !== ORGANIZATION_ADMIN_ROLE_ID) {
    throw new Error("FORBIDDEN");
  }

  const parsed = getAuditLogsSchema.safeParse(query);

  if (!parsed.success) {
    throw new Error("INVALID_QUERY_PARAMS");
  }

  const { page, limit, userId, action, startDate, endDate } = parsed.data;
  const offset = (page - 1) * limit;

  const filters = {
    organizationId: actor.organizationId,
    userId,
    action,
    startDate,
    endDate,
  };

  const connection = await db.getConnection();

  try {
    const [auditLogs, total] = await Promise.all([
      findAuditLogs(connection, filters, limit, offset),
      countAuditLogs(connection, filters),
    ]);

    return {
      auditLogs,
      pagination: {
        page,
        limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / limit),
      },
    };
  } finally {
    connection.release();
  }
}

// Retrieve users in the authenticated organization for actor filtering.
export async function getAuditLogUsersService(
  actor: AuditLogActor
): Promise<AuditLogFilterUser[]> {
  if (actor.roleId !== ORGANIZATION_ADMIN_ROLE_ID) {
    throw new Error("FORBIDDEN");
  }

  const connection = await db.getConnection();

  try {
    return await findAuditLogUsersByOrganization(
      connection,
      actor.organizationId
    );
  } finally {
    connection.release();
  }
}