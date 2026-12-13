import { Router } from "express";
import authenticate from "../middleware/authMiddleware.js";
import allowRoles from "../middleware/roleMiddleware.js";
import { createAdminUser, createUser, listUsers, updateUser } from "../controllers/userController.js";

const router = Router();
router.use(authenticate, allowRoles("Admin"));
router.get("/", listUsers);
router.post("/admins", createAdminUser);
router.post("/", createUser);
router.patch("/:id", updateUser);

export default router;
