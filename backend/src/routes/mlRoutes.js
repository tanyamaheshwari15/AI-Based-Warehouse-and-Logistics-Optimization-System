import { Router } from "express";
import authenticate from "../middleware/authMiddleware.js";
import allowRoles from "../middleware/roleMiddleware.js";
import {
  forecastInventoryDemand,
  predictInventoryAnomalyForRecord
} from "../controllers/mlController.js";

const router = Router();

router.use(authenticate);
router.post(
  "/inventory/:id/anomaly",
  allowRoles("Admin", "Warehouse Manager"),
  predictInventoryAnomalyForRecord
);
router.post(
  "/inventory/:id/demand-forecast",
  allowRoles("Admin", "Warehouse Manager"),
  forecastInventoryDemand
);

export default router;
