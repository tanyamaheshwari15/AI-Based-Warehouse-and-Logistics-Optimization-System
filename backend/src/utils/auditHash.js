import { createHash } from "node:crypto";

function normalize(value) {
  if (value instanceof Date) return value.toISOString();
  if (value && typeof value.toHexString === "function") return value.toHexString();
  if (Array.isArray(value)) return value.map(normalize);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.keys(value).sort().map((key) => [key, normalize(value[key])])
    );
  }
  return value;
}

export function auditPayload(event) {
  return normalize({
    actor: String(event.actor),
    action: event.action,
    entityType: event.entityType,
    entityId: event.entityId,
    previousValue: event.previousValue ?? null,
    updatedValue: event.updatedValue ?? null,
    reason: event.reason || "",
    timestamp: new Date(event.timestamp).toISOString(),
    previousHash: event.previousHash,
  });
}

export function calculateAuditHash(event) {
  return createHash("sha256")
    .update(JSON.stringify(auditPayload(event)))
    .digest("hex");
}
