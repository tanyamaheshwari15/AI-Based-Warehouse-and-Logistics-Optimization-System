import test from "node:test";
import assert from "node:assert/strict";
import Inventory from "../src/models/Inventory.js";
import { calculateAuditHash } from "../src/utils/auditHash.js";

test("usable inventory is based on physical verification and excludes reservations and damage", () => {
  const record = new Inventory({
    SKU: "SKU-1",
    productName: "Sample product",
    warehouseId: "507f1f77bcf86cd799439011",
    recordedQuantity: 500,
    physicalVerifiedQuantity: 40,
    reservedQuantity: 12,
    damagedQuantity: 5,
  });
  assert.equal(record.usableQuantity, 23);
});

test("usable inventory never falls below zero and unverified stock is not counted", () => {
  const overcommitted = new Inventory({
    SKU: "SKU-2",
    productName: "Sample product",
    warehouseId: "507f1f77bcf86cd799439011",
    physicalVerifiedQuantity: 3,
    reservedQuantity: 4,
    damagedQuantity: 2,
  });
  const unverified = new Inventory({
    SKU: "SKU-3",
    productName: "Sample product",
    warehouseId: "507f1f77bcf86cd799439011",
    recordedQuantity: 90,
  });
  assert.equal(overcommitted.usableQuantity, 0);
  assert.equal(unverified.usableQuantity, 0);
});

test("audit hashes are stable and change when an event field changes", () => {
  const event = {
    actor: "507f1f77bcf86cd799439011",
    action: "Inventory verified",
    entityType: "Inventory",
    entityId: "INV-1",
    previousValue: { recorded: 20, physical: 18 },
    updatedValue: { physical: 18, status: "Needs Review" },
    reason: "Cycle count",
    timestamp: new Date("2026-12-13T10:00:00.000Z"),
    previousHash: "GENESIS",
  };
  const originalHash = calculateAuditHash(event);
  assert.equal(calculateAuditHash(event), originalHash);
  assert.notEqual(calculateAuditHash({ ...event, reason: "Changed reason" }), originalHash);
});
