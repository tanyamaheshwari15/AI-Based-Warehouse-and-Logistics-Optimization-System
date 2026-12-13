import mongoose from "mongoose";

const discrepancySchema = new mongoose.Schema({
  recordedQuantity: { type: Number, required: true, min: 0 },
  physicalQuantity: { type: Number, required: true, min: 0 },
  discrepancy: { type: Number, required: true },
  verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  verifiedAt: { type: Date, required: true },
  reason: { type: String, required: true, trim: true, maxlength: 500 },
}, { _id: false });

const inventorySchema = new mongoose.Schema({
  SKU: { type: String, required: true, trim: true, uppercase: true },
  productName: { type: String, required: true, trim: true, maxlength: 160 },
  warehouseId: { type: mongoose.Schema.Types.ObjectId, ref: "Warehouse", required: true },
  recordedQuantity: { type: Number, required: true, min: 0, default: 0 },
  reservedQuantity: { type: Number, required: true, min: 0, default: 0 },
  damagedQuantity: { type: Number, required: true, min: 0, default: 0 },
  physicalVerifiedQuantity: { type: Number, min: 0, default: null },
  lastVerifiedAt: { type: Date, default: null },
  verificationStatus: { type: String, enum: ["Verified", "Needs Review", "Unreliable"], default: "Needs Review" },
  discrepancyHistory: { type: [discrepancySchema], default: [] },
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true },
});

inventorySchema.index({ SKU: 1, warehouseId: 1 }, { unique: true });
inventorySchema.index({ productName: "text", SKU: "text" });
inventorySchema.virtual("usableQuantity").get(function getUsableQuantity() {
  const verified = this.physicalVerifiedQuantity ?? 0;
  return Math.max(0, verified - this.reservedQuantity - this.damagedQuantity);
});

export default mongoose.model("Inventory", inventorySchema);
