import AuditLog from "../models/AuditLog.js";
import { calculateAuditHash } from "./auditHash.js";

let writeQueue = Promise.resolve();

export function recordAuditEvent(event) {
  const operation = writeQueue.then(async () => {
    const previous = await AuditLog.findOne()
      .sort({ timestamp: -1, _id: -1 })
      .select("+currentHash")
      .lean();
    const timestamp = new Date();
    const previousHash = previous?.currentHash || "GENESIS";
    const record = {
      ...event,
      actor: event.actor.toString(),
      entityId: String(event.entityId),
      previousHash,
      timestamp,
    };
    record.currentHash = calculateAuditHash(record);
    return AuditLog.create(record);
  });
  writeQueue = operation.then(() => undefined, () => undefined);
  return operation;
}
