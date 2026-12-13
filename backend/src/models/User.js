
import mongoose from "mongoose";

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
    minlength: 2,
    maxlength: 80
  },
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true,
    maxlength: 254
  },
  passwordHash: {
    type: String,
    required: true,
    select: false
  },
  role: {
    type: String,
    enum: ["Admin", "Warehouse Manager", "Customer"],
    required: true,
    default: "Customer"
  },
  accountStatus: {
    type: String,
    enum: ["Active", "Suspended"],
    default: "Active",
    required: true
  }
}, {
  timestamps: true,
  toJSON: {
    transform(_document, result) {
      delete result.passwordHash;
      return result;
    }
  }
});

export default mongoose.model("User", userSchema);