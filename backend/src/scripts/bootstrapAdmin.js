import bcrypt from "bcrypt";
import mongoose from "mongoose";
import dotenv from "dotenv";
import { fileURLToPath } from "node:url";
import path from "node:path";
import connectDatabase from "../config/db.js";
import User from "../models/User.js";

dotenv.config({ path: path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../.env") });

try {
  await connectDatabase();
  if (await User.exists({ role: "Admin" })) {
    console.log("An administrator already exists; no account was created.");
  } else {
    const name = process.env.BOOTSTRAP_ADMIN_NAME?.trim();
    const email = process.env.BOOTSTRAP_ADMIN_EMAIL?.trim().toLowerCase();
    const password = process.env.BOOTSTRAP_ADMIN_PASSWORD;
    if (!name || name.length < 2 || name.length > 80 || !email || email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      typeof password !== "string" || password.length < 12 || password.length > 128) {
      throw new Error("Set a valid BOOTSTRAP_ADMIN_NAME and BOOTSTRAP_ADMIN_EMAIL, plus a BOOTSTRAP_ADMIN_PASSWORD of 12 to 128 characters.");
    }
    if (await User.exists({ email })) {
      throw new Error("A user already exists with the bootstrap email; bootstrap will not change that user's role.");
    }

    await User.create({
      name,
      email,
      passwordHash: await bcrypt.hash(password, 12),
      role: "Admin",
    });
    console.log("Initial administrator account created.");
  }
} catch (error) {
  console.error("Administrator bootstrap failed:", error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
