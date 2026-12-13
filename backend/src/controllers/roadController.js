import Road from "../models/Road.js";
import { recordAuditEvent } from "../utils/auditLogger.js";
import ApiError from "../utils/ApiError.js";
import { generatedId, nonNegativeNumber, requiredText } from "../utils/ids.js";

export async function listRoads(_req, res) {
  const data = await Road.find().sort({ source: 1, destination: 1 });
  return res.json({ data });
}

export async function createRoad(req, res) {
  const body = req.body || {};
  const distance = nonNegativeNumber(body.distance, "Distance");
  const road = await Road.create({
    roadId: generatedId("RD"),
    source: requiredText(body.source, "Source", 160),
    destination: requiredText(body.destination, "Destination", 160),
    distance,
    travelWeight: nonNegativeNumber(body.travelWeight ?? distance, "Travel weight"),
    status: body.status || "Available",
  });
  await recordAuditEvent({
    actor: req.user._id,
    action: "Road connection created",
    entityType: "Road",
    entityId: road.roadId,
    previousValue: null,
    updatedValue: road.toObject(),
    reason: requiredText(body.reason || "Road network setup", "Reason", 500),
  });
  return res.status(201).json({ data: road });
}

export async function updateRoad(req, res) {
  const road = await Road.findById(req.params.id);
  if (!road) throw new ApiError(404, "Road connection not found.");
  const body = req.body || {};
  const previousValue = road.toObject();
  for (const field of ["source", "destination"]) {
    if (body[field] !== undefined) road[field] = requiredText(body[field], field, 160);
  }
  for (const field of ["distance", "travelWeight"]) {
    if (body[field] !== undefined) road[field] = nonNegativeNumber(body[field], field);
  }
  if (body.status !== undefined) road.status = body.status;
  await road.save();
  await recordAuditEvent({
    actor: req.user._id,
    action: "Road connection updated",
    entityType: "Road",
    entityId: road.roadId,
    previousValue,
    updatedValue: road.toObject(),
    reason: requiredText(body.reason, "Reason", 500),
  });
  return res.json({ data: road });
}

export async function deleteRoad(req, res) {
  const road = await Road.findById(req.params.id);
  if (!road) throw new ApiError(404, "Road connection not found.");
  await road.deleteOne();
  await recordAuditEvent({
    actor: req.user._id,
    action: "Road connection deleted",
    entityType: "Road",
    entityId: road.roadId,
    previousValue: road.toObject(),
    updatedValue: null,
    reason: requiredText(req.body?.reason, "Reason", 500),
  });
  return res.json({ message: "Road connection deleted." });
}
