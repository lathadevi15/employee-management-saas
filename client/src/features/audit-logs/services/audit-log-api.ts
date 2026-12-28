import apiClient from "@/services/api-client";
import type {
  AuditLogsResponse,
  AuditLogUserOption,
  GetAuditLogsParams,
} from "../audit-log-types";

export async function getAuditLogs(
  params: GetAuditLogsParams = {}
): Promise<AuditLogsResponse> {
  const {
    page = 1,
    limit = 10,
    userId,
    action,
    startDate,
    endDate,
  } = params;

  const response = await apiClient.get<AuditLogsResponse>("/audit-logs", {
    params: {
      page,
      limit,
      ...(userId !== undefined ? { userId } : {}),
      ...(action !== undefined ? { action } : {}),
      ...(startDate ? { startDate } : {}),
      ...(endDate ? { endDate } : {}),
    },
  });

  return response.data;
}

export async function getAuditLogUsers(): Promise<AuditLogUserOption[]> {
  const response = await apiClient.get<{ users: AuditLogUserOption[] }>(
    "/audit-logs/users"
  );

  return response.data.users;
}
