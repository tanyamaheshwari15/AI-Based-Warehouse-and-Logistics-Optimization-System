import mongoose from "mongoose";
import ApiError from "../utils/ApiError.js";

export default function errorHandler(error, _req, res, _next) {
  if (error instanceof mongoose.Error.ValidationError) {
    return res.status(400).json({ message: error.message });
  }
  if (error instanceof mongoose.Error.CastError) {
    return res.status(400).json({ message: "The supplied record identifier is invalid." });
  }
  if (error?.code === 11000) {
    return res.status(409).json({ message: "A record with the supplied unique value already exists." });
  }
  if (error instanceof SyntaxError && error.status === 400 && "body" in error) {
    return res.status(400).json({ message: "Request body must contain valid JSON." });
  }
  if (error instanceof ApiError) {
    return res.status(error.statusCode).json({ message: error.message });
  }

  console.error("Unhandled API error:", error?.message || "Unknown error");
  return res.status(500).json({ message: "An unexpected server error occurred." });
}
