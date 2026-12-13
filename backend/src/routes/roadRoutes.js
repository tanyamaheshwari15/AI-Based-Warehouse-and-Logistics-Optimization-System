import { Router } from "express";
import authenticate from "../middleware/authMiddleware.js";
import allowRoles from "../middleware/roleMiddleware.js";
import { createRoad, deleteRoad, listRoads, updateRoad } from "../controllers/roadController.js";

const router = Router();
router.use(authenticate, allowRoles("Admin", "Warehouse Manager"));
router.get("/", listRoads);
router.post("/", allowRoles("Admin"), createRoad);
router.patch("/:id", allowRoles("Admin"), updateRoad);
router.delete("/:id", allowRoles("Admin"), deleteRoad);

export default router;
