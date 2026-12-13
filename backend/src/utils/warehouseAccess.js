import Warehouse from "../models/Warehouse.js";
import ApiError from "./ApiError.js";

export async function getManagedWarehouseIds(user) {
  return Warehouse.distinct("_id", { assignedManager: user._id });
}

export function assertWarehouseAccess(warehouse, user) {
  if (
    user.role === "Warehouse Manager" &&
    (!warehouse || String(warehouse.assignedManager) !== String(user._id))
  ) {
    throw new ApiError(404, "Warehouse not found.");
  }
}
