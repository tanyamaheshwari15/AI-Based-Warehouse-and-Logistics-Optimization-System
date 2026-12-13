import { Router } from "express";
import authenticate from "../middleware/authMiddleware.js";
import allowRoles from "../middleware/roleMiddleware.js";
import { listAuditEvents, verifyAuditChain } from "../controllers/auditController.js";

const router = Router();
router.use(authenticate, allowRoles("Admin", "Warehouse Manager"));
router.get("/verify", verifyAuditChain);
router.get("/", listAuditEvents);

export default router;
