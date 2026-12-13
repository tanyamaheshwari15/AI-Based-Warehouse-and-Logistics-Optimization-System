import Inventory from "../models/Inventory.js";
import Order from "../models/Order.js";
import Warehouse from "../models/Warehouse.js";
import { recordAuditEvent } from "../utils/auditLogger.js";
import ApiError from "../utils/ApiError.js";
import { byIdOrCode, generatedId, nonNegativeNumber, requiredText } from "../utils/ids.js";
import { assertWarehouseAccess, getManagedWarehouseIds } from "../utils/warehouseAccess.js";

const nextMilestone = {
  ORDER_PLACED: "WAREHOUSE_ALLOCATED",
  WAREHOUSE_ALLOCATED: "PROCESSING",
  PROCESSING: "DISPATCHED",
  DISPATCHED: "IN_TRANSIT",
  IN_TRANSIT: "DELIVERED",
};

async function findOrder(id) {
  const order = await Order.findOne(byIdOrCode(Order, id, "orderId"));
  if (!order) throw new ApiError(404, "Order not found.");
  return order;
}

export async function assertOrderAccess(order, user) {
  if (user.role === "Customer" && String(order.customerId) !== String(user._id)) {
    throw new ApiError(404, "Order not found.");
  }
  if (user.role === "Warehouse Manager") {
    const warehouseIds = await getManagedWarehouseIds(user);
    if (order.assignedWarehouse) {
      if (!warehouseIds.some((id) => String(id) === String(order.assignedWarehouse))) {
        throw new ApiError(404, "Order not found.");
      }
    } else {
      const inventory = await Inventory.exists({
        SKU: order.SKU,
        warehouseId: { $in: warehouseIds },
      });
      if (order.deliveryStatus !== "ORDER_PLACED" || !inventory) {
        throw new ApiError(404, "Order not found.");
      }
    }
  }
}

export async function createOrder(req, res) {
  const body = req.body || {};
  const SKU = requiredText(body.SKU || body.sku, "SKU", 80).toUpperCase();
  const quantity = nonNegativeNumber(body.quantity, "Quantity", false);
  if (!Number.isInteger(quantity)) throw new ApiError(400, "Quantity must be a whole number.");
  const inventoryRecords = await Inventory.find({ SKU }).sort({ physicalVerifiedQuantity: -1 });
  if (inventoryRecords.length === 0) throw new ApiError(400, "This SKU is not in the product catalogue.");
  const availableQuantity = inventoryRecords.reduce((total, record) => total + record.usableQuantity, 0);
  if (availableQuantity < quantity) {
    throw new ApiError(409, `Only ${availableQuantity} verified units are currently available.`);
  }
  const inventory = inventoryRecords[0];
  const timestamp = new Date();
  const order = await Order.create({
    orderId: generatedId("ORD"),
    customerId: req.user._id,
    SKU,
    productName: inventory.productName,
    quantity,
    deliveryAddress: requiredText(body.deliveryAddress, "Delivery address", 500),
    allocationStatus: "PENDING",
    processingStatus: "PENDING",
    deliveryStatus: "ORDER_PLACED",
    trackingHistory: [{
      status: "ORDER_PLACED",
      updatedBy: req.user._id,
      timestamp,
      remarks: "Order placed by customer.",
    }],
  });
  await recordAuditEvent({
    actor: req.user._id,
    action: "Customer order placed",
    entityType: "Order",
    entityId: order.orderId,
    previousValue: null,
    updatedValue: order.toObject(),
    reason: "Customer order placement",
  });
  return res.status(201).json({ data: order });
}

export async function listOrders(req, res) {
  let filter = {};
  if (req.user.role === "Customer") {
    filter = { customerId: req.user._id };
  } else if (req.user.role === "Warehouse Manager") {
    const warehouseIds = await getManagedWarehouseIds(req.user);
    const managedSkus = await Inventory.distinct("SKU", { warehouseId: { $in: warehouseIds } });
    filter = {
      $or: [
        { assignedWarehouse: { $in: warehouseIds } },
        { deliveryStatus: "ORDER_PLACED", SKU: { $in: managedSkus } },
      ],
    };
  }
  const data = await Order.find(filter)
    .populate("assignedWarehouse", "warehouseId name location")
    .sort({ createdAt: -1 });
  return res.json({ data });
}

export async function getOrder(req, res) {
  const order = await findOrder(req.params.id);
  await assertOrderAccess(order, req.user);
  await order.populate("assignedWarehouse", "warehouseId name location");
  return res.json({ data: order });
}

export async function getOrderTracking(req, res) {
  const order = await findOrder(req.params.id);
  await assertOrderAccess(order, req.user);
  await order.populate("trackingHistory.updatedBy", "name role");
  return res.json({
    orderId: order.orderId,
    currentStatus: order.deliveryStatus,
    trackingHistory: order.trackingHistory,
  });
}

export async function updateOrderStatus(req, res) {
  const order = await findOrder(req.params.id);
  await assertOrderAccess(order, req.user);
  const body = req.body || {};
  const status = body.deliveryStatus;
  if (!Object.hasOwn(nextMilestone, order.deliveryStatus) || nextMilestone[order.deliveryStatus] !== status) {
    throw new ApiError(400, "Order status transition is not permitted.");
  }
  const previousValue = {
    allocationStatus: order.allocationStatus,
    processingStatus: order.processingStatus,
    deliveryStatus: order.deliveryStatus,
    assignedWarehouse: order.assignedWarehouse,
  };

  if (status === "WAREHOUSE_ALLOCATED") {
    if (!body.assignedWarehouseId) throw new ApiError(400, "assignedWarehouseId is required for allocation.");
    const warehouse = await Warehouse.findOne(byIdOrCode(Warehouse, body.assignedWarehouseId, "warehouseId"));
    if (!warehouse || warehouse.operationalStatus === "Inactive") {
      throw new ApiError(400, "An active warehouse must be assigned.");
    }
    assertWarehouseAccess(warehouse, req.user);
    order.assignedWarehouse = warehouse._id;
    order.allocationStatus = "ALLOCATED";
  } else if (status === "PROCESSING") {
    if (!order.assignedWarehouse) throw new ApiError(400, "Allocate the order to a warehouse before processing.");
    order.processingStatus = "PROCESSING";
  } else if (status === "DISPATCHED") {
    order.processingStatus = "COMPLETED";
  }

  const timestamp = new Date();
  order.deliveryStatus = status;
  order.trackingHistory.push({
    status,
    updatedBy: req.user._id,
    timestamp,
    remarks: typeof body.remarks === "string" ? body.remarks.trim().slice(0, 500) : "",
  });
  await order.save();
  await recordAuditEvent({
    actor: req.user._id,
    action: `Order status changed to ${status}`,
    entityType: "Order",
    entityId: order.orderId,
    previousValue,
    updatedValue: {
      allocationStatus: order.allocationStatus,
      processingStatus: order.processingStatus,
      deliveryStatus: order.deliveryStatus,
      assignedWarehouse: order.assignedWarehouse,
    },
    reason: body.remarks || "Operational order status update",
  });
  return res.json({ data: order });
}
