import mongoose from "mongoose";

const warehouseSchema = new mongoose.Schema({
  warehouseId: { type: String, required: true, unique: true, trim: true },
  name: { type: String, required: true, trim: true, maxlength: 120 },
  location: { type: String, required: true, trim: true, maxlength: 240 },
  assignedManager: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  latitude: { type: Number, min: -90, max: 90, default: null },
  longitude: { type: Number, min: -180, max: 180, default: null },
  capacity: { type: Number, required: true, min: 0 },
  operationalStatus: { type: String, enum: ["Active", "Inactive", "Near capacity"], default: "Active", required: true },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
}, { timestamps: true });

warehouseSchema.index({ assignedManager: 1 });

export default mongoose.model("Warehouse", warehouseSchema);
