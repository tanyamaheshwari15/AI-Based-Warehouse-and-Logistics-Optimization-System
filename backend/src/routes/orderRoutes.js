import { Router } from "express";
import authenticate from "../middleware/authMiddleware.js";
import allowRoles from "../middleware/roleMiddleware.js";
import { createOrder, getOrder, getOrderTracking, listOrders, updateOrderStatus } from "../controllers/orderController.js";

const router = Router();
router.use(authenticate);
router.post("/", allowRoles("Customer"), createOrder);
router.get("/", allowRoles("Admin", "Warehouse Manager", "Customer"), listOrders);
router.get("/:id/tracking", allowRoles("Admin", "Warehouse Manager", "Customer"), getOrderTracking);
router.get("/:id", allowRoles("Admin", "Warehouse Manager", "Customer"), getOrder);
router.patch("/:id/status", allowRoles("Admin", "Warehouse Manager"), updateOrderStatus);

export default router;
