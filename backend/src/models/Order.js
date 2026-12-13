import mongoose from "mongoose";

const trackingEventSchema = new mongoose.Schema({
  status: {
    type: String,
    enum: ["ORDER_PLACED", "WAREHOUSE_ALLOCATED", "PROCESSING", "DISPATCHED", "IN_TRANSIT", "DELIVERED"],
    required: true,
  },
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  timestamp: { type: Date, required: true, default: Date.now },
  remarks: { type: String, trim: true, maxlength: 500, default: "" },
}, { _id: false });

const orderSchema = new mongoose.Schema({
  orderId: { type: String, required: true, unique: true, trim: true },
  customerId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  SKU: { type: String, required: true, trim: true, uppercase: true },
  productName: { type: String, required: true, trim: true, maxlength: 160 },
  quantity: { type: Number, required: true, min: 1 },
  deliveryAddress: { type: String, required: true, trim: true, maxlength: 500 },
  assignedWarehouse: { type: mongoose.Schema.Types.ObjectId, ref: "Warehouse", default: null },
  allocationStatus: { type: String, enum: ["PENDING", "ALLOCATED", "UNAVAILABLE"], default: "PENDING" },
  processingStatus: { type: String, enum: ["PENDING", "PROCESSING", "COMPLETED"], default: "PENDING" },
  deliveryStatus: {
    type: String,
    enum: ["ORDER_PLACED", "WAREHOUSE_ALLOCATED", "PROCESSING", "DISPATCHED", "IN_TRANSIT", "DELIVERED"],
    default: "ORDER_PLACED",
  },
  trackingNumber: { type: String, trim: true, default: null },
  trackingHistory: { type: [trackingEventSchema], default: [] },
}, { timestamps: true });

orderSchema.index({ customerId: 1, createdAt: -1 });

export default mongoose.model("Order", orderSchema);
