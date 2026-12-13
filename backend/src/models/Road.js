import mongoose from "mongoose";

const roadSchema = new mongoose.Schema({
  roadId: { type: String, required: true, unique: true, trim: true },
  source: { type: String, required: true, trim: true, maxlength: 160 },
  destination: { type: String, required: true, trim: true, maxlength: 160 },
  distance: { type: Number, required: true, min: 0 },
  travelWeight: { type: Number, required: true, min: 0 },
  status: { type: String, enum: ["Available", "Blocked"], default: "Available", required: true },
}, { timestamps: true });

roadSchema.index({ source: 1, destination: 1 });

export default mongoose.model("Road", roadSchema);
