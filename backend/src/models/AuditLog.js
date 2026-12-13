import mongoose from "mongoose";

const auditLogSchema = new mongoose.Schema({
  actor: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  action: { type: String, required: true, trim: true, maxlength: 160 },
  entityType: { type: String, required: true, trim: true, maxlength: 80 },
  entityId: { type: String, required: true, trim: true, maxlength: 120 },
  previousValue: { type: mongoose.Schema.Types.Mixed, default: null },
  updatedValue: { type: mongoose.Schema.Types.Mixed, default: null },
  reason: { type: String, trim: true, maxlength: 500, default: "" },
  timestamp: { type: Date, required: true, default: Date.now },
  previousHash: { type: String, required: true, select: false },
  currentHash: { type: String, required: true, select: false },
}, { versionKey: false });

auditLogSchema.index({ timestamp: 1, _id: 1 });

export default mongoose.model("AuditLog", auditLogSchema);
