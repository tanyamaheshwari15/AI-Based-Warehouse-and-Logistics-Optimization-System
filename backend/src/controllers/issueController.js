import Inventory from "../models/Inventory.js";
import Issue from "../models/Issue.js";
import Order from "../models/Order.js";
import Warehouse from "../models/Warehouse.js";
import User from "../models/User.js";
import { recordAuditEvent } from "../utils/auditLogger.js";
import ApiError from "../utils/ApiError.js";
import { byIdOrCode, generatedId, requiredText } from "../utils/ids.js";
import { assertOrderAccess } from "./orderController.js";
import { assertWarehouseAccess, getManagedWarehouseIds } from "../utils/warehouseAccess.js";

export async function listIssues(req, res) {
  let filter = {};
  if (req.user.role === "Customer") {
    filter = { createdBy: req.user._id };
  } else if (req.user.role === "Warehouse Manager") {
    const warehouseIds = await getManagedWarehouseIds(req.user);
    const managedSkus = await Inventory.distinct("SKU", {
      warehouseId: { $in: warehouseIds },
    });
    const orderIds = await Order.distinct("_id", {
      $or: [
        { assignedWarehouse: { $in: warehouseIds } },
        { deliveryStatus: "ORDER_PLACED", SKU: { $in: managedSkus } },
      ],
    });
    filter = {
      $and: [
        {
          $or: [
            { linkedWarehouseId: null },
            { linkedWarehouseId: { $in: warehouseIds } },
          ],
        },
        {
          $or: [
            { linkedOrderId: null },
            { linkedOrderId: { $in: orderIds } },
          ],
        },
        {
          $or: [
            { createdBy: req.user._id },
            { assignedTo: req.user._id },
            { linkedWarehouseId: { $in: warehouseIds } },
            { linkedOrderId: { $in: orderIds } },
          ],
        },
      ],
    };
  }
  const data = await Issue.find(filter)
    .populate("linkedOrderId", "orderId SKU productName")
    .populate("linkedWarehouseId", "warehouseId name")
    .populate("assignedTo", "name email role")
    .populate("createdBy", "name email role")
    .sort({ createdAt: -1 });
  return res.json({ data });
}

export async function createIssue(req, res) {
  const body = req.body || {};
  let linkedOrder = null;
  let linkedWarehouse = null;
  let assignedTo = null;

  if (body.linkedOrderId) {
    linkedOrder = await Order.findOne(byIdOrCode(Order, body.linkedOrderId, "orderId"));
    if (!linkedOrder) throw new ApiError(404, "Linked order not found.");
    await assertOrderAccess(linkedOrder, req.user);
  }
  if (body.linkedWarehouseId) {
    linkedWarehouse = await Warehouse.findOne(byIdOrCode(Warehouse, body.linkedWarehouseId, "warehouseId"));
    if (!linkedWarehouse) throw new ApiError(404, "Linked warehouse not found.");
    assertWarehouseAccess(linkedWarehouse, req.user);
  }
  if (body.assignedTo && req.user.role !== "Customer") {
    if (req.user.role === "Warehouse Manager" && String(body.assignedTo) !== String(req.user._id)) {
      throw new ApiError(403, "Warehouse Managers may only assign issues to themselves.");
    }
    assignedTo = await User.findById(body.assignedTo);
    if (!assignedTo || assignedTo.role === "Customer" || assignedTo.accountStatus !== "Active") {
      throw new ApiError(400, "Assigned user must be an active administrator or warehouse manager.");
    }
  }

  const status = "Open";
  const issue = await Issue.create({
    issueId: generatedId("ISS"),
    type: body.type,
    linkedOrderId: linkedOrder?._id || null,
    linkedWarehouseId: linkedWarehouse?._id || null,
    linkedSKU: body.linkedSKU || linkedOrder?.SKU || null,
    description: requiredText(body.description, "Description", 2000),
    evidence: Array.isArray(body.evidence) ? body.evidence.filter((value) => typeof value === "string").slice(0, 10) : [],
    assignedTo: assignedTo?._id || null,
    status,
    createdBy: req.user._id,
    history: [{ actor: req.user._id, action: "Issue reported", status, note: "" }],
  });
  await recordAuditEvent({
    actor: req.user._id,
    action: "Issue reported",
    entityType: "Issue",
    entityId: issue.issueId,
    previousValue: null,
    updatedValue: issue.toObject(),
    reason: "Issue creation",
  });
  return res.status(201).json({ data: issue });
}

export async function updateIssue(req, res) {
  const issue = await Issue.findOne(byIdOrCode(Issue, req.params.id, "issueId"));
  if (!issue) throw new ApiError(404, "Issue not found.");
  if (req.user.role === "Customer" && String(issue.createdBy) !== String(req.user._id)) {
    throw new ApiError(404, "Issue not found.");
  }
  if (req.user.role === "Warehouse Manager") {
    const warehouseIds = await getManagedWarehouseIds(req.user);
    const hasWarehouseLink = Boolean(issue.linkedWarehouseId);
    const hasWarehouseAccess = !hasWarehouseLink || warehouseIds.some((id) => String(id) === String(issue.linkedWarehouseId));
    const linkedOrder = issue.linkedOrderId ? await Order.findById(issue.linkedOrderId) : null;
    let orderIsManaged = !issue.linkedOrderId;
    if (linkedOrder) {
      try {
        await assertOrderAccess(linkedOrder, req.user);
        orderIsManaged = true;
      } catch (error) {
        if (!(error instanceof ApiError) || error.statusCode !== 404) throw error;
      }
    }
    if (!hasWarehouseAccess || !orderIsManaged) {
      throw new ApiError(404, "Issue not found.");
    }
    if (
      String(issue.createdBy) !== String(req.user._id) &&
      String(issue.assignedTo || "") !== String(req.user._id) &&
      !hasWarehouseAccess &&
      !orderIsManaged
    ) {
      throw new ApiError(404, "Issue not found.");
    }
  }
  const body = req.body || {};
  const previousValue = issue.toObject();
  if (body.status !== undefined) issue.status = body.status;
  if (body.assignedTo !== undefined) {
    if (req.user.role === "Warehouse Manager" && body.assignedTo && String(body.assignedTo) !== String(req.user._id)) {
      throw new ApiError(403, "Warehouse Managers may only assign issues to themselves.");
    }
    const user = body.assignedTo ? await User.findById(body.assignedTo) : null;
    if (body.assignedTo && (!user || user.role === "Customer" || user.accountStatus !== "Active")) {
      throw new ApiError(400, "Assigned user must be an active administrator or warehouse manager.");
    }
    issue.assignedTo = user?._id || null;
  }
  if (body.description !== undefined) issue.description = requiredText(body.description, "Description", 2000);
  if (body.evidence !== undefined) {
    if (!Array.isArray(body.evidence) || body.evidence.some((item) => typeof item !== "string")) {
      throw new ApiError(400, "Evidence must be an array of strings.");
    }
    issue.evidence = body.evidence.slice(0, 10);
  }
  const note = typeof body.note === "string" ? body.note.trim().slice(0, 500) : "";
  issue.history.push({
    actor: req.user._id,
    action: requiredText(body.action || "Issue updated", "Action", 160),
    status: issue.status,
    note,
  });
  await issue.save();
  await recordAuditEvent({
    actor: req.user._id,
    action: "Issue updated",
    entityType: "Issue",
    entityId: issue.issueId,
    previousValue,
    updatedValue: issue.toObject(),
    reason: note || "Issue management update",
  });
  return res.json({ data: issue });
}
