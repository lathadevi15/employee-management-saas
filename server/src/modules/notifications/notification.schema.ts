import { z } from "zod";

export const getNotificationsSchema = z.object({
  page: z.coerce
    .number()
    .int()
    .positive()
    .default(1),

  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(100)
    .default(20),

  filter: z.enum(["all", "unread", "read"]).default("all"),
});

export type GetNotificationsQuery = z.infer<
  typeof getNotificationsSchema
>;