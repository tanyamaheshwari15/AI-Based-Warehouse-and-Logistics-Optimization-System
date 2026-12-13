import mongoose from "mongoose";
import ApiError from "./ApiError.js";

export function generatedId(prefix) {
  return `${prefix}-${new mongoose.Types.ObjectId().toString().slice(-8).toUpperCase()}`;
}

export function byIdOrCode(Model, id, codeField) {
  return mongoose.isValidObjectId(id) ? { _id: id } : { [codeField]: id };
}

export function requiredText(value, label, maxLength = 500) {
  if (typeof value !== "string" || !value.trim() || value.trim().length > maxLength) {
    throw new ApiError(400, `${label} is required and must be at most ${maxLength} characters.`);
  }
  return value.trim();
}

export function nonNegativeNumber(value, label, allowZero = true) {
  const number = Number(value);
  if (!Number.isFinite(number) || number < 0 || (!allowZero && number === 0)) {
    throw new ApiError(400, `${label} must be ${allowZero ? "a non-negative" : "a positive"} number.`);
  }
  return number;
}
