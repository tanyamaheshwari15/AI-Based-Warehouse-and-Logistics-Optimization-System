import AuditLog from "../models/AuditLog.js";
import { calculateAuditHash } from "../utils/auditHash.js";

export async function listAuditEvents(req, res) {
  const filter = req.user.role === "Warehouse Manager" ? { actor: req.user._id } : {};
  const records = await AuditLog.find(filter)
    .populate("actor", "name email role")
    .sort({ timestamp: -1, _id: -1 })
    .limit(250)
    .lean();
  const data = records.map((record) => ({
    id: record._id,
    actor: record.actor,
    action: record.action,
    entityType: record.entityType,
    entityId: record.entityId,
    previousValue: req.user.role === "Admin" ? record.previousValue : undefined,
    updatedValue: req.user.role === "Admin" ? record.updatedValue : undefined,
    reason: record.reason,
    timestamp: record.timestamp,
  }));
  return res.json({ data });
}

export async function verifyAuditChain(_req, res) {
  const records = await AuditLog.find()
    .select("+previousHash +currentHash")
    .sort({ timestamp: 1, _id: 1 })
    .lean();
  let expectedPreviousHash = "GENESIS";
  let valid = true;

  for (const record of records) {
    const expectedHash = calculateAuditHash(record);
    if (record.previousHash !== expectedPreviousHash || record.currentHash !== expectedHash) {
      valid = false;
      break;
    }
    expectedPreviousHash = record.currentHash;
  }

  return res.json({
    valid,
    checkedCount: records.length,
    tamperingDetected: !valid,
    integrityStatus: valid ? "Verified" : "Failed",
  });
}
