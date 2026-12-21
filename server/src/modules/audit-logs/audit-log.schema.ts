import { z } from "zod";
import { AUDIT_ACTIONS } from "./audit-log.types.js";

export const getAuditLogsSchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),

    limit: z.coerce.number().int().min(1).max(100).default(10),

    userId: z.coerce.number().int().positive().optional(),

    action: z.enum(AUDIT_ACTIONS).optional(),

    startDate: z.iso.date().optional(),

    endDate: z.iso.date().optional(),
  })
  .refine(
    (data) =>
      !data.startDate || !data.endDate || data.endDate >= data.startDate,
    {
      message: "End date cannot be earlier than start date",
      path: ["endDate"],
    }
  );

export type GetAuditLogsQuery = z.infer<typeof getAuditLogsSchema>;
