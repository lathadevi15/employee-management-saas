import { Router } from "express";
import { authenticate } from "../../middleware/auth.middleware.js";
import { getAuditLogsController } from "./audit-log.controller.js";

const router = Router();

router.get("/", authenticate, getAuditLogsController);

export default router;
