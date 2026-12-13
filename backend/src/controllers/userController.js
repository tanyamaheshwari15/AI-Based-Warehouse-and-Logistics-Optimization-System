import bcrypt from "bcrypt";
import User from "../models/User.js";
import { recordAuditEvent } from "../utils/auditLogger.js";
import ApiError from "../utils/ApiError.js";
import { requiredText } from "../utils/ids.js";

const userView = (user) => ({
  id: user.id,
  name: user.name,
  email: user.email,
  role: user.role,
  accountStatus: user.accountStatus,
  createdAt: user.createdAt,
});

export async function listUsers(_req, res) {
  const users = await User.find().sort({ createdAt: -1 });
  return res.json({ data: users.map(userView) });
}

async function createManagedUser(req, role, minimumPasswordLength) {
  const body = req.body || {};
  const name = requiredText(body.name, "Name", 80);
  if (name.length < 2) throw new ApiError(400, "Name must contain at least 2 characters.");
  const email = requiredText(body.email, "Email", 254).toLowerCase();
  const password = body.password;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new ApiError(400, "A valid email address is required.");
  if (typeof password !== "string" || password.length < minimumPasswordLength || password.length > 128) {
    throw new ApiError(400, `Password must contain ${minimumPasswordLength} to 128 characters.`);
  }
  if (!["Admin", "Warehouse Manager", "Customer"].includes(role)) {
    throw new ApiError(400, "A valid account role is required.");
  }
  const user = await User.create({ name, email, passwordHash: await bcrypt.hash(password, 12), role });
  await recordAuditEvent({
    actor: req.user._id,
    action: `User created with role ${role}`,
    entityType: "User",
    entityId: user.id,
    previousValue: null,
    updatedValue: userView(user),
    reason: "Administrator account management",
  });
  return user;
}

export async function createUser(req, res) {
  const role = req.body?.role;
  if (role === "Admin") {
    throw new ApiError(400, "Create administrator accounts using the dedicated admin endpoint.");
  }
  const user = await createManagedUser(req, role, 8);
  return res.status(201).json({ data: userView(user) });
}

export async function createAdminUser(req, res) {
  const user = await createManagedUser(req, "Admin", 12);
  return res.status(201).json({ data: userView(user) });
}

export async function updateUser(req, res) {
  const user = await User.findById(req.params.id);
  if (!user) throw new ApiError(404, "User not found.");
  const body = req.body || {};
  const previousValue = userView(user);
  if (body.accountStatus !== undefined) user.accountStatus = body.accountStatus;
  if (body.role !== undefined) {
    if (!["Admin", "Warehouse Manager", "Customer"].includes(body.role)) {
      throw new ApiError(400, "A valid account role is required.");
    }
    user.role = body.role;
  }
  await user.save();
  await recordAuditEvent({
    actor: req.user._id,
    action: "User account updated",
    entityType: "User",
    entityId: user.id,
    previousValue,
    updatedValue: userView(user),
    reason: "Administrator account management",
  });
  return res.json({ data: userView(user) });
}
