import { Response } from "express";
import { AuthenticatedRequest } from "../../middleware/auth.middleware.js";
import { getAuditLogsService } from "./audit-log.service.js";

// Retrieve paginated and filtered audit logs for the authenticated organization.
export async function getAuditLogsController(
  req: AuthenticatedRequest,
  res: Response
) {
  if (!req.user) {
    return res.status(401).json({
      message: "Authentication required",
    });
  }

  try {
    const result = await getAuditLogsService(
      {
        userId: req.user.userId,
        organizationId: req.user.organizationId,
        roleId: req.user.roleId,
      },
      req.query
    );

    return res.status(200).json(result);
  } catch (error: unknown) {
    if (error instanceof Error) {
      if (error.message === "FORBIDDEN") {
        return res.status(403).json({
          message: "You are not allowed to view audit logs",
        });
      }

      if (error.message === "INVALID_QUERY_PARAMS") {
        return res.status(400).json({
          message: "Invalid audit log query parameters",
        });
      }
    }

    console.error("Get audit logs error:", error);

    return res.status(500).json({
      message: "Failed to retrieve audit logs",
    });
  }
}
