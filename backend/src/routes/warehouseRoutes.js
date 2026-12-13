import { Router } from "express";
import authenticate from "../middleware/authMiddleware.js";
import allowRoles from "../middleware/roleMiddleware.js";
import { createWarehouse, deleteWarehouse, getWarehouse, listWarehouses, updateWarehouse } from "../controllers/warehouseController.js";

const router = Router();
router.use(authenticate);
router.get("/", listWarehouses);
router.get("/:id", allowRoles("Admin", "Warehouse Manager"), getWarehouse);
router.post("/", allowRoles("Admin"), createWarehouse);
router.patch("/:id", allowRoles("Admin"), updateWarehouse);
router.delete("/:id", allowRoles("Admin"), deleteWarehouse);

export default router;
