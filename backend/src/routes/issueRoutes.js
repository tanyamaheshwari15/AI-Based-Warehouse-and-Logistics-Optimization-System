import { Router } from "express";
import authenticate from "../middleware/authMiddleware.js";
import allowRoles from "../middleware/roleMiddleware.js";
import { createIssue, listIssues, updateIssue } from "../controllers/issueController.js";

const router = Router();
router.use(authenticate);
router.get("/", allowRoles("Admin", "Warehouse Manager", "Customer"), listIssues);
router.post("/", allowRoles("Admin", "Warehouse Manager", "Customer"), createIssue);
router.patch("/:id", allowRoles("Admin", "Warehouse Manager"), updateIssue);

export default router;
