import mongoose from "mongoose";

const issueHistorySchema = new mongoose.Schema({
  actor: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  action: { type: String, required: true, trim: true, maxlength: 160 },
  status: { type: String, enum: ["Open", "In progress", "Resolved", "Closed"], required: true },
  timestamp: { type: Date, default: Date.now, required: true },
  note: { type: String, trim: true, maxlength: 500, default: "" },
}, { _id: false });

const issueSchema = new mongoose.Schema({
  issueId: { type: String, required: true, unique: true, trim: true },
  type: { type: String, enum: ["Inventory", "Delivery", "Maintenance", "Support"], required: true },
  linkedOrderId: { type: mongoose.Schema.Types.ObjectId, ref: "Order", default: null },
  linkedWarehouseId: { type: mongoose.Schema.Types.ObjectId, ref: "Warehouse", default: null },
  linkedSKU: { type: String, trim: true, uppercase: true, default: null },
  description: { type: String, required: true, trim: true, maxlength: 2000 },
  evidence: { type: [String], default: [] },
  assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  status: { type: String, enum: ["Open", "In progress", "Resolved", "Closed"], default: "Open", required: true },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  history: { type: [issueHistorySchema], default: [] },
}, { timestamps: true });

issueSchema.index({ createdBy: 1, createdAt: -1 });

export default mongoose.model("Issue", issueSchema);
