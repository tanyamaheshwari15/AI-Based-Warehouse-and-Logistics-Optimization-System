import mongoose from "mongoose";
import Inventory from "../models/Inventory.js";
import Order from "../models/Order.js";
import User from "../models/User.js";
import Warehouse from "../models/Warehouse.js";
import { recordAuditEvent } from "../utils/auditLogger.js";
import ApiError from "../utils/ApiError.js";
import { byIdOrCode, generatedId, nonNegativeNumber, requiredText } from "../utils/ids.js";
import { assertWarehouseAccess } from "../utils/warehouseAccess.js";

export async function listWarehouses(req, res) {
  const filter = req.user.role === "Customer"
    ? { operationalStatus: "Active" }
    : req.user.role === "Warehouse Manager"
      ? { assignedManager: req.user._id }
      : {};
  const data = await Warehouse.find(filter).sort({ name: 1 });
  return res.json({ data });
}

export async function getWarehouse(req, res) {
  const warehouse = await Warehouse.findOne(byIdOrCode(Warehouse, req.params.id, "warehouseId"));
  if (!warehouse) throw new ApiError(404, "Warehouse not found.");
  assertWarehouseAccess(warehouse, req.user);
  return res.json({ data: warehouse });
}

async function findActiveManager(managerId) {
  if (!managerId) return null;
  if (!mongoose.isValidObjectId(managerId)) {
    throw new ApiError(400, "A valid Warehouse Manager must be selected.");
  }
  const manager = await User.findOne({
    _id: managerId,
    role: "Warehouse Manager",
    accountStatus: "Active",
  });
  if (!manager) throw new ApiError(400, "An active Warehouse Manager must be selected.");
  return manager._id;
}

export async function createWarehouse(req, res) {
  const body = req.body || {};
  const assignedManager = await findActiveManager(body.assignedManager);
  const warehouse = await Warehouse.create({
    warehouseId: generatedId("WH"),
    name: requiredText(body.name, "Name", 120),
    location: requiredText(body.location, "Location", 240),
    assignedManager,
    latitude: body.latitude === undefined ? null : Number(body.latitude),
    longitude: body.longitude === undefined ? null : Number(body.longitude),
    capacity: nonNegativeNumber(body.capacity, "Capacity"),
    operationalStatus: body.operationalStatus || body.status || "Active",
    createdBy: req.user._id,
  });
  await recordAuditEvent({
    actor: req.user._id,
    action: "Warehouse created",
    entityType: "Warehouse",
    entityId: warehouse.warehouseId,
    previousValue: null,
    updatedValue: warehouse.toObject(),
    reason: requiredText(body.reason || "Warehouse setup", "Reason", 500),
  });
  return res.status(201).json({ data: warehouse });
}

export async function updateWarehouse(req, res) {
  const warehouse = await Warehouse.findOne(byIdOrCode(Warehouse, req.params.id, "warehouseId"));
  if (!warehouse) throw new ApiError(404, "Warehouse not found.");
  const body = req.body || {};
  const previousValue = warehouse.toObject();
  const allowedFields = ["name", "location", "capacity", "latitude", "longitude", "operationalStatus", "status"];
  for (const field of allowedFields) {
    if (body[field] === undefined) continue;
    if (field === "capacity") warehouse.capacity = nonNegativeNumber(body[field], "Capacity");
    else if (field === "name") warehouse.name = requiredText(body[field], "Name", 120);
    else if (field === "location") warehouse.location = requiredText(body[field], "Location", 240);
    else if (field === "latitude" || field === "longitude") warehouse[field] = Number(body[field]);
    else warehouse.operationalStatus = body[field];
  }
  if (body.assignedManager !== undefined) {
    warehouse.assignedManager = await findActiveManager(body.assignedManager);
  }
  await warehouse.save();
  await recordAuditEvent({
    actor: req.user._id,
    action: "Warehouse updated",
    entityType: "Warehouse",
    entityId: warehouse.warehouseId,
    previousValue,
    updatedValue: warehouse.toObject(),
    reason: requiredText(body.reason, "Reason", 500),
  });
  return res.json({ data: warehouse });
}

export async function deleteWarehouse(req, res) {
  const warehouse = await Warehouse.findOne(byIdOrCode(Warehouse, req.params.id, "warehouseId"));
  if (!warehouse) throw new ApiError(404, "Warehouse not found.");
  const [inventoryCount, orderCount] = await Promise.all([
    Inventory.countDocuments({ warehouseId: warehouse._id }),
    Order.countDocuments({ assignedWarehouse: warehouse._id }),
  ]);
  if (inventoryCount || orderCount) {
    throw new ApiError(409, "Warehouse is linked to inventory or orders. Deactivate it instead.");
  }
  await warehouse.deleteOne();
  await recordAuditEvent({
    actor: req.user._id,
    action: "Warehouse deleted",
    entityType: "Warehouse",
    entityId: warehouse.warehouseId,
    previousValue: warehouse.toObject(),
    updatedValue: null,
    reason: requiredText(req.body?.reason, "Reason", 500),
  });
  return res.json({ message: "Warehouse deleted." });
}
