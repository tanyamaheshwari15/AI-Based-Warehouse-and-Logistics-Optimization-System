import jwt from "jsonwebtoken";
import User from "../models/User.js";
import ApiError from "../utils/ApiError.js";

export default async function authenticate(req, _res, next) {
  const authorization = req.get("authorization") || "";
  const [scheme, token] = authorization.split(" ");
  if (scheme !== "Bearer" || !token) {
    throw new ApiError(401, "Authentication is required.");
  }

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    throw new ApiError(401, "The access token is invalid or expired.");
  }

  const user = await User.findById(payload.sub);
  if (!user || user.accountStatus !== "Active") {
    throw new ApiError(401, "The account is unavailable.");
  }

  req.user = user;
  next();
}
