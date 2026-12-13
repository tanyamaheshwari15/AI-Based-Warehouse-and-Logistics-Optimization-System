import mongoose from "mongoose";
import Inventory from "../models/Inventory.js";
import Warehouse from "../models/Warehouse.js";
import { recordAuditEvent } from "../utils/auditLogger.js";
import ApiError from "../utils/ApiError.js";
import { byIdOrCode, generatedId, nonNegativeNumber, requiredText } from "../utils/ids.js";
import { assertWarehouseAccess, getManagedWarehouseIds } from "../utils/warehouseAccess.js";

async function findWarehouse(id, user) {
  const warehouse = await Warehouse.findOne(byIdOrCode(Warehouse, id, "warehouseId"));
  if (!warehouse) throw new ApiError(404, "Warehouse not found.");
  assertWarehouseAccess(warehouse, user);
  return warehouse;
}

export async function listInventory(req, res) {
  const filter = {};
  if (req.user.role === "Warehouse Manager") {
    filter.warehouseId = { $in: await getManagedWarehouseIds(req.user) };
  }
  if (req.query.warehouse) {
    const warehouse = await findWarehouse(req.query.warehouse, req.user);
    filter.warehouseId = warehouse._id;
  }
  if (req.query.search) {
    const term = String(req.query.search).trim();
    filter.$or = [
      { SKU: { $regex: term, $options: "i" } },
      { productName: { $regex: term, $options: "i" } },
    ];
  }
  if (req.query.status) filter.verificationStatus = req.query.status;
  const data = await Inventory.find(filter).populate("warehouseId", "warehouseId name location").sort({ SKU: 1 });
  return res.json({ data });
}

export async function productCatalog(_req, res) {
  const records = await Inventory.find()
    .select("SKU productName physicalVerifiedQuantity reservedQuantity damagedQuantity")
    .sort({ productName: 1 });
  const products = new Map();
  for (const record of records) {
    const available = record.usableQuantity > 0;
    const current = products.get(record.SKU);
    if (current) {
      current.availableQuantity += record.usableQuantity;
      current.availableForOrdering ||= available;
    }
    else {
      products.set(record.SKU, {
        SKU: record.SKU,
        productName: record.productName,
        availableForOrdering: available,
        availableQuantity: record.usableQuantity,
      });
    }
  }
  return res.json({ data: [...products.values()] });
}

export async function getInventoryRecord(req, res) {
  const record = await Inventory.findById(req.params.id).populate("warehouseId", "warehouseId name location assignedManager");
  if (!record) throw new ApiError(404, "Inventory record not found.");
  assertWarehouseAccess(record.warehouseId, req.user);
  return res.json({ data: record });
}

export async function createInventoryRecord(req, res) {
  const body = req.body || {};
  const warehouse = await findWarehouse(requiredText(body.warehouseId, "Warehouse", 100), req.user);
  const record = await Inventory.create({
    SKU: requiredText(body.SKU, "SKU", 80),
    productName: requiredText(body.productName, "Product name", 160),
    warehouseId: warehouse._id,
    recordedQuantity: nonNegativeNumber(body.recordedQuantity ?? 0, "Recorded quantity"),
    reservedQuantity: nonNegativeNumber(body.reservedQuantity ?? 0, "Reserved quantity"),
    damagedQuantity: nonNegativeNumber(body.damagedQuantity ?? 0, "Damaged quantity"),
    physicalVerifiedQuantity: body.physicalVerifiedQuantity === undefined
      ? null
      : nonNegativeNumber(body.physicalVerifiedQuantity, "Physical verified quantity"),
    verificationStatus: body.verificationStatus || "Needs Review",
  });
  await recordAuditEvent({
    actor: req.user._id,
    action: "Inventory record created",
    entityType: "Inventory",
    entityId: record.id,
    previousValue: null,
    updatedValue: record.toObject(),
    reason: requiredText(body.reason || "Inventory setup", "Reason", 500),
  });
  return res.status(201).json({ data: record });
}

export async function updateInventoryRecord(req, res) {
  const record = await Inventory.findById(req.params.id);
  if (!record) throw new ApiError(404, "Inventory record not found.");
  const currentWarehouse = await Warehouse.findById(record.warehouseId);
  assertWarehouseAccess(currentWarehouse, req.user);
  const body = req.body || {};
  const previousValue = record.toObject();
  for (const field of ["recordedQuantity", "reservedQuantity", "damagedQuantity"]) {
    if (body[field] !== undefined) record[field] = nonNegativeNumber(body[field], field);
  }
  if (body.productName !== undefined) record.productName = requiredText(body.productName, "Product name", 160);
  if (body.warehouseId !== undefined) record.warehouseId = (await findWarehouse(body.warehouseId, req.user))._id;
  await record.save();
  await recordAuditEvent({
    actor: req.user._id,
    action: "Inventory record updated",
    entityType: "Inventory",
    entityId: record.id,
    previousValue,
    updatedValue: record.toObject(),
    reason: requiredText(body.reason, "Reason", 500),
  });
  return res.json({ data: record });
}

export async function verifyInventory(req, res) {
  const body = req.body || {};
  const recordId = requiredText(body.inventoryId || body.id || "", "Inventory ID or SKU", 100);
  let filter = mongoose.isValidObjectId(recordId)
    ? { _id: recordId }
    : { SKU: recordId.toUpperCase() };
  if (req.user.role === "Warehouse Manager") {
    filter.warehouseId = { $in: await getManagedWarehouseIds(req.user) };
  }
  if (body.warehouseId) filter.warehouseId = (await findWarehouse(body.warehouseId, req.user))._id;
  const record = await Inventory.findOne(filter);
  if (!record) throw new ApiError(404, "Inventory record not found.");
  const warehouse = await Warehouse.findById(record.warehouseId);
  assertWarehouseAccess(warehouse, req.user);
  if (!mongoose.isValidObjectId(recordId) && !body.warehouseId) {
    const matchesFilter = { SKU: recordId.toUpperCase() };
    if (req.user.role === "Warehouse Manager") {
      matchesFilter.warehouseId = { $in: await getManagedWarehouseIds(req.user) };
    }
    const matches = await Inventory.countDocuments(matchesFilter);
    if (matches > 1) throw new ApiError(400, "warehouseId is required when the SKU exists in multiple warehouses.");
  }

  const physicalQuantity = nonNegativeNumber(body.physicalQuantity, "Physical quantity");
  const reason = requiredText(body.reason, "Reason", 500);
  const previousValue = record.toObject();
  const verifiedAt = new Date();
  const discrepancy = physicalQuantity - record.recordedQuantity;
  record.physicalVerifiedQuantity = physicalQuantity;
  record.lastVerifiedAt = verifiedAt;
  record.verificationStatus = discrepancy === 0 ? "Verified" : "Needs Review";
  record.discrepancyHistory.push({
    recordedQuantity: record.recordedQuantity,
    physicalQuantity,
    discrepancy,
    verifiedBy: req.user._id,
    verifiedAt,
    reason,
  });
  await record.save();
  await recordAuditEvent({
    actor: req.user._id,
    action: "Inventory physically verified",
    entityType: "Inventory",
    entityId: record.id,
    previousValue,
    updatedValue: record.toObject(),
    reason,
  });
  return res.json({ data: record, discrepancy, verifiedAt });
}
