import apiClient from "@/services/api-client";
import type { AuditLogsResponse } from "../audit-log-types";

export async function getAuditLogs(
  page: number = 1,
  limit: number = 10
): Promise<AuditLogsResponse> {
  const response = await apiClient.get<AuditLogsResponse>("/audit-logs", {
    params: {
      page,
      limit,
    },
  });

  return response.data;
}
