import Inventory from "../models/Inventory.js";
import Order from "../models/Order.js";
import ApiError from "../utils/ApiError.js";
import { assertWarehouseAccess } from "../utils/warehouseAccess.js";
import {
  predictDemand,
  predictInventoryAnomaly
} from "../services/fastApiClient.js";

const DAY_IN_MILLISECONDS = 24 * 60 * 60 * 1000;
const DEMAND_HISTORY_DAYS = 14;
const DEMAND_FEATURE_COLUMNS = [
  "product_id",
  "lag_1",
  "lag_7",
  "lag_14",
  "rolling_mean_7",
  "rolling_mean_14",
  "day_of_week",
  "month",
  "day_of_year"
];

function resolveDataCoProductId(sku) {
  // This must be an operator-maintained authoritative crosswalk, not an inferred SKU conversion.
  const mappingJson = process.env.ML_PRODUCT_ID_MAP;
  if (!mappingJson?.trim()) {
    throw new ApiError(
      400,
      "No verified DataCo product ID mapping is configured for this SKU."
    );
  }

  let skuToProductId;
  try {
    skuToProductId = JSON.parse(mappingJson);
  } catch {
    throw new ApiError(500, "Demand product mapping configuration is invalid.");
  }

  if (
    skuToProductId === null ||
    typeof skuToProductId !== "object" ||
    Array.isArray(skuToProductId)
  ) {
    throw new ApiError(500, "Demand product mapping configuration is invalid.");
  }

  const productId = Object.hasOwn(skuToProductId, sku)
    ? skuToProductId[sku]
    : null;
  if (!Number.isSafeInteger(productId) || productId <= 0) {
    throw new ApiError(
      400,
      "No verified DataCo product ID mapping is configured for this SKU."
    );
  }

  return productId;
}

function utcDateKey(date) {
  return date.toISOString().slice(0, 10);
}

function utcDayStart(date) {
  return new Date(Date.UTC(
    date.getUTCFullYear(),
    date.getUTCMonth(),
    date.getUTCDate()
  ));
}

async function createDemandFeatures(sku, productId, warehouse, user) {
  const forecastDate = utcDayStart(new Date());
  const previousDay = new Date(
    forecastDate.getTime() - DAY_IN_MILLISECONDS
  );
  const historyStart = new Date(
    forecastDate.getTime() - DEMAND_HISTORY_DAYS * DAY_IN_MILLISECONDS
  );
  const match = {
    SKU: sku,
    createdAt: { $lt: forecastDate }
  };

  // Managers only use order history assigned to the warehouse they can access.
  if (user.role === "Warehouse Manager") {
    match.assignedWarehouse = warehouse._id;
  }

  const [history = { bounds: [], daily: [] }] = await Order.aggregate([
    { $match: match },
    {
      $facet: {
        bounds: [
          {
            $group: {
              _id: null,
              firstOrderAt: { $min: "$createdAt" },
              lastOrderAt: { $max: "$createdAt" }
            }
          }
        ],
        daily: [
          {
            $match: {
              createdAt: {
                $gte: historyStart,
                $lt: forecastDate
              }
            }
          },
          {
            $group: {
              _id: {
                $dateToString: {
                  format: "%Y-%m-%d",
                  date: "$createdAt",
                  timezone: "UTC"
                }
              },
              dailyDemand: { $sum: "$quantity" }
            }
          },
          { $sort: { _id: 1 } }
        ]
      }
    }
  ]);

  const bounds = history.bounds[0];
  if (!bounds) {
    throw new ApiError(
      400,
      "Insufficient order history: no orders exist for this SKU and warehouse."
    );
  }

  const firstOrderAt = new Date(bounds.firstOrderAt);
  const lastOrderAt = new Date(bounds.lastOrderAt);
  if (
    !Number.isFinite(firstOrderAt.getTime()) ||
    !Number.isFinite(lastOrderAt.getTime())
  ) {
    throw new ApiError(
      500,
      "Stored order history contains invalid timestamps."
    );
  }

  if (
    firstOrderAt > historyStart ||
    utcDateKey(lastOrderAt) !== utcDateKey(previousDay)
  ) {
    throw new ApiError(
      400,
      "Insufficient order history: forecasting requires at least 14 days of history ending on the previous UTC day."
    );
  }

  const demandByDay = new Map();
  for (const dailyRecord of history.daily) {
    if (
      typeof dailyRecord._id !== "string" ||
      typeof dailyRecord.dailyDemand !== "number" ||
      !Number.isFinite(dailyRecord.dailyDemand) ||
      dailyRecord.dailyDemand < 0
    ) {
      throw new ApiError(
        500,
        "Stored order history contains invalid daily demand values."
      );
    }
    demandByDay.set(dailyRecord._id, dailyRecord.dailyDemand);
  }

  const dailyDemand = [];
  for (let daysAgo = DEMAND_HISTORY_DAYS; daysAgo >= 1; daysAgo -= 1) {
    const date = new Date(
      forecastDate.getTime() - daysAgo * DAY_IN_MILLISECONDS
    );
    dailyDemand.push(demandByDay.get(utcDateKey(date)) ?? 0);
  }

  const targetYearStart = Date.UTC(forecastDate.getUTCFullYear(), 0, 1);
  const dayOfYear = Math.floor(
    (forecastDate.getTime() - targetYearStart) / DAY_IN_MILLISECONDS
  ) + 1;
  const rollingMean = (values) => (
    values.reduce((total, value) => total + value, 0) / values.length
  );

  const features = {
    product_id: productId,
    lag_1: dailyDemand[13],
    lag_7: dailyDemand[7],
    lag_14: dailyDemand[0],
    rolling_mean_7: rollingMean(dailyDemand.slice(7)),
    rolling_mean_14: rollingMean(dailyDemand),
    day_of_week: (forecastDate.getUTCDay() + 6) % 7,
    month: forecastDate.getUTCMonth() + 1,
    day_of_year: dayOfYear
  };
  if (!Object.values(features).every(Number.isFinite)) {
    throw new ApiError(
      500,
      "Stored order history produced invalid demand features."
    );
  }

  return {
    forecastDate: utcDateKey(forecastDate),
    features: Object.fromEntries(
      DEMAND_FEATURE_COLUMNS.map((column) => [column, features[column]])
    )
  };
}

export async function predictInventoryAnomalyForRecord(req, res) {
  const inventory = await Inventory.findById(req.params.id)
    .populate(
      "warehouseId",
      "warehouseId name location assignedManager"
    );

  if (!inventory) {
    throw new ApiError(404, "Inventory record not found.");
  }

  assertWarehouseAccess(inventory.warehouseId, req.user);
  if (!inventory.warehouseId) {
    throw new ApiError(404, "Warehouse not found.");
  }

  if (inventory.physicalVerifiedQuantity == null) {
    throw new ApiError(
      400,
      "Inventory must have a verified physical quantity before anomaly prediction."
    );
  }

  const prediction = await predictInventoryAnomaly({
    recorded_quantity: inventory.recordedQuantity,
    physical_quantity: inventory.physicalVerifiedQuantity,
    reserved_quantity: inventory.reservedQuantity,
    damaged_quantity: inventory.damagedQuantity
  });

  return res.json({
    data: {
      inventoryId: String(inventory._id),
      SKU: inventory.SKU,
      productName: inventory.productName,
      warehouse: {
        id: String(inventory.warehouseId._id),
        warehouseId: inventory.warehouseId.warehouseId,
        name: inventory.warehouseId.name,
        location: inventory.warehouseId.location
      },
      anomaly_score: prediction.anomaly_score,
      threshold: prediction.threshold,
      is_anomaly: prediction.is_anomaly,
      label: prediction.label
    }
  });
}

export async function forecastInventoryDemand(req, res) {
  const inventory = await Inventory.findById(req.params.id)
    .populate(
      "warehouseId",
      "warehouseId name location assignedManager"
    );

  if (!inventory) {
    throw new ApiError(404, "Inventory record not found.");
  }

  assertWarehouseAccess(inventory.warehouseId, req.user);
  if (!inventory.warehouseId) {
    throw new ApiError(404, "Warehouse not found.");
  }

  const productId = resolveDataCoProductId(inventory.SKU);
  const { forecastDate, features } = await createDemandFeatures(
    inventory.SKU,
    productId,
    inventory.warehouseId,
    req.user
  );
  const prediction = await predictDemand(features);

  return res.json({
    data: {
      inventoryId: String(inventory._id),
      SKU: inventory.SKU,
      productName: inventory.productName,
      warehouse: {
        id: String(inventory.warehouseId._id),
        warehouseId: inventory.warehouseId.warehouseId,
        name: inventory.warehouseId.name,
        location: inventory.warehouseId.location
      },
      forecast_date: forecastDate,
      predicted_daily_demand: prediction.predicted_daily_demand
    }
  });
}
