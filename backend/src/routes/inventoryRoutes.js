import { Router } from "express";
import authenticate from "../middleware/authMiddleware.js";
import allowRoles from "../middleware/roleMiddleware.js";
import { createInventoryRecord, getInventoryRecord, listInventory, productCatalog, updateInventoryRecord, verifyInventory } from "../controllers/inventoryController.js";

const router = Router();
router.use(authenticate);
router.get("/catalog", productCatalog);
router.post("/verify", allowRoles("Admin", "Warehouse Manager"), verifyInventory);
router.get("/", allowRoles("Admin", "Warehouse Manager"), listInventory);
router.get("/:id", allowRoles("Admin", "Warehouse Manager"), getInventoryRecord);
router.post("/", allowRoles("Admin", "Warehouse Manager"), createInventoryRecord);
router.patch("/:id", allowRoles("Admin", "Warehouse Manager"), updateInventoryRecord);

export default router;
