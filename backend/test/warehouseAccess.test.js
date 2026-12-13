import assert from "node:assert/strict";
import test from "node:test";
import mongoose from "mongoose";
import ApiError from "../src/utils/ApiError.js";
import { assertWarehouseAccess } from "../src/utils/warehouseAccess.js";

test("Warehouse Managers can access only warehouses assigned to them", () => {
  const managerId = new mongoose.Types.ObjectId();
  const otherManagerId = new mongoose.Types.ObjectId();
  const manager = { _id: managerId, role: "Warehouse Manager" };

  assert.doesNotThrow(() => assertWarehouseAccess({ assignedManager: managerId }, manager));
  assert.throws(
    () => assertWarehouseAccess({ assignedManager: otherManagerId }, manager),
    (error) => error instanceof ApiError && error.statusCode === 404
  );
  assert.throws(
    () => assertWarehouseAccess(null, manager),
    (error) => error instanceof ApiError && error.statusCode === 404
  );
});

test("Warehouse access checks do not restrict Admins", () => {
  assert.doesNotThrow(() =>
    assertWarehouseAccess({ assignedManager: new mongoose.Types.ObjectId() }, { role: "Admin" })
  );
});
