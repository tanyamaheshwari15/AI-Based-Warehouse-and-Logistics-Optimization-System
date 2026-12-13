import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import ApiError from "../utils/ApiError.js";
import { requiredText } from "../utils/ids.js";

const publicUser = (user) => ({
  id: user.id,
  name: user.name,
  email: user.email,
  role: user.role,
  accountStatus: user.accountStatus,
});

function issueToken(user) {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error("JWT_SECRET is required.");
  return jwt.sign({ sub: user.id, role: user.role }, secret, {
    expiresIn: process.env.JWT_EXPIRES_IN || "8h",
  });
}

export async function register(req, res) {
  const name = requiredText(req.body?.name, "Name", 80);
  const email = requiredText(req.body?.email, "Email", 254).toLowerCase();
  const password = req.body?.password;
  const role = req.body?.role || "Customer";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new ApiError(400, "A valid email address is required.");
  }
  if (typeof password !== "string" || password.length < 8 || password.length > 128) {
    throw new ApiError(400, "Password must contain 8 to 128 characters.");
  }
  if (!["Customer", "Warehouse Manager"].includes(role)) {
    throw new ApiError(403, "Public registration cannot create administrator accounts.");
  }

  const user = await User.create({
    name,
    email,
    passwordHash: await bcrypt.hash(password, 12),
    role,
  });
  return res.status(201).json({ user: publicUser(user), token: issueToken(user) });
}

export async function login(req, res) {
  const email = requiredText(req.body?.email, "Email", 254).toLowerCase();
  const password = req.body?.password;
  if (typeof password !== "string" || password.length === 0 || password.length > 128) {
    throw new ApiError(400, "Password is required.");
  }

  const user = await User.findOne({ email }).select("+passwordHash");
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    throw new ApiError(401, "Email or password is incorrect.");
  }
  if (user.accountStatus !== "Active") {
    throw new ApiError(403, "This account is suspended.");
  }
  return res.json({ user: publicUser(user), token: issueToken(user) });
}

export async function currentUser(req, res) {
  return res.json({ user: publicUser(req.user) });
}
