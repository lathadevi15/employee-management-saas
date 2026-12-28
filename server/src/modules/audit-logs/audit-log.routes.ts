import { Router } from "express";
import { authenticate } from "../../middleware/auth.middleware.js";
import {
  getAuditLogsController,
  getAuditLogUsersController,
} from "./audit-log.controller.js";

const router = Router();

router.get("/", authenticate, getAuditLogsController);
router.get("/users", authenticate, getAuditLogUsersController);

export default router;
