import assert from "node:assert/strict";
import test from "node:test";
import mongoose from "mongoose";
import Inventory from "../src/models/Inventory.js";
import { predictInventoryAnomalyForRecord } from "../src/controllers/mlController.js";
import { predictInventoryAnomaly } from "../src/services/fastApiClient.js";
import ApiError from "../src/utils/ApiError.js";

const prediction = {
  anomaly_score: -0.62,
  threshold: -0.6,
  is_anomaly: 1,
  label: "anomaly",
};

async function withFetch(fetchImplementation, operation, serviceUrl) {
  const originalFetch = globalThis.fetch;
  const originalServiceUrl = process.env.ML_SERVICE_URL;
  globalThis.fetch = fetchImplementation;
  if (serviceUrl === undefined) {
    delete process.env.ML_SERVICE_URL;
  } else {
    process.env.ML_SERVICE_URL = serviceUrl;
  }

  try {
    return await operation();
  } finally {
    globalThis.fetch = originalFetch;
    if (originalServiceUrl === undefined) {
      delete process.env.ML_SERVICE_URL;
    } else {
      process.env.ML_SERVICE_URL = originalServiceUrl;
    }
  }
}

async function withInventoryRecord(record, operation) {
  const originalFindById = Inventory.findById;
  Inventory.findById = () => ({
    populate: async () => record,
  });

  try {
    return await operation();
  } finally {
    Inventory.findById = originalFindById;
  }
}

test("FastAPI client posts the payload and returns the validated prediction", async () => {
  const payload = {
    recorded_quantity: 20,
    physical_quantity: 18,
    reserved_quantity: 3,
    damaged_quantity: 1,
  };
  let capturedUrl;
  let capturedOptions;

  const result = await withFetch(
    async (url, options) => {
      capturedUrl = String(url);
      capturedOptions = options;
      return {
        ok: true,
        status: 200,
        json: async () => prediction,
      };
    },
    () => predictInventoryAnomaly(payload),
    "http://ml-service.test:8000/"
  );

  assert.equal(
    capturedUrl,
    "http://ml-service.test:8000/predict/inventory-anomaly"
  );
  assert.equal(capturedOptions.method, "POST");
  assert.equal(capturedOptions.headers["content-type"], "application/json");
  assert.deepEqual(JSON.parse(capturedOptions.body), payload);
  assert.deepEqual(result, prediction);
});

test("FastAPI client maps network failures to a safe 503 error", async () => {
  await withFetch(
    async () => {
      throw new TypeError("private network detail");
    },
    async () => {
      await assert.rejects(
        () => predictInventoryAnomaly({}),
        (error) =>
          error instanceof ApiError &&
          error.statusCode === 503 &&
          !error.message.includes("private network detail")
      );
    }
  );
});

test("FastAPI client maps request timeouts to a safe 503 error", async () => {
  const originalSetTimeout = globalThis.setTimeout;
  const originalClearTimeout = globalThis.clearTimeout;
  globalThis.setTimeout = (callback) => {
    queueMicrotask(callback);
    return 0;
  };
  globalThis.clearTimeout = () => {};

  try {
    await withFetch(
      (_url, options) => new Promise((_resolve, reject) => {
        const abort = () => {
          const error = new Error("private timeout detail");
          error.name = "AbortError";
          reject(error);
        };
        if (options.signal.aborted) {
          abort();
        } else {
          options.signal.addEventListener("abort", abort, { once: true });
        }
      }),
      async () => {
        await assert.rejects(
          () => predictInventoryAnomaly({}),
          (error) =>
            error instanceof ApiError &&
            error.statusCode === 503 &&
            error.message.includes("timed out") &&
            !error.message.includes("private timeout detail")
        );
      }
    );
  } finally {
    globalThis.setTimeout = originalSetTimeout;
    globalThis.clearTimeout = originalClearTimeout;
  }
});

test("FastAPI client maps upstream errors and invalid JSON safely", async () => {
  await withFetch(
    async () => ({
      ok: false,
      status: 500,
      json: async () => ({ detail: "private upstream detail" }),
    }),
    async () => {
      await assert.rejects(
        () => predictInventoryAnomaly({}),
        (error) =>
          error instanceof ApiError &&
          error.statusCode === 502 &&
          !error.message.includes("private upstream detail")
      );
    }
  );

  await withFetch(
    async () => ({
      ok: true,
      status: 200,
      json: async () => {
        throw new SyntaxError("private parser detail");
      },
    }),
    async () => {
      await assert.rejects(
        () => predictInventoryAnomaly({}),
        (error) =>
          error instanceof ApiError &&
          error.statusCode === 502 &&
          !error.message.includes("private parser detail")
      );
    }
  );
});

test("controller sends verified inventory quantities and returns prediction data", async () => {
  const managerId = new mongoose.Types.ObjectId();
  const inventoryId = new mongoose.Types.ObjectId();
  const warehouseId = new mongoose.Types.ObjectId();
  const warehouse = {
    _id: warehouseId,
    warehouseId: "WH-01",
    name: "North Warehouse",
    location: "North District",
    assignedManager: managerId,
  };
  const inventory = {
    _id: inventoryId,
    SKU: "SKU-01",
    productName: "Sample product",
    recordedQuantity: 20,
    physicalVerifiedQuantity: 18,
    reservedQuantity: 3,
    damagedQuantity: 1,
    verificationStatus: "Needs Review",
    warehouseId: warehouse,
  };
  let sentPayload;
  let responseBody;

  await withInventoryRecord(inventory, () =>
    withFetch(
      async (_url, options) => {
        sentPayload = JSON.parse(options.body);
        return {
          ok: true,
          status: 200,
          json: async () => prediction,
        };
      },
      async () => {
        await predictInventoryAnomalyForRecord(
          {
            params: { id: String(inventoryId) },
            user: { _id: managerId, role: "Warehouse Manager" },
          },
          {
            json(body) {
              responseBody = body;
              return body;
            },
          }
        );
      }
    )
  );

  assert.deepEqual(sentPayload, {
    recorded_quantity: 20,
    physical_quantity: 18,
    reserved_quantity: 3,
    damaged_quantity: 1,
  });
  assert.deepEqual(responseBody.data, {
    inventoryId: String(inventoryId),
    SKU: "SKU-01",
    productName: "Sample product",
    warehouse: {
      id: String(warehouseId),
      warehouseId: "WH-01",
      name: "North Warehouse",
      location: "North District",
    },
    ...prediction,
  });
  assert.equal(inventory.verificationStatus, "Needs Review");
});

test("controller rejects unverified inventory and unauthorized warehouses", async () => {
  const managerId = new mongoose.Types.ObjectId();
  const otherManagerId = new mongoose.Types.ObjectId();
  const inventoryId = new mongoose.Types.ObjectId();
  const warehouse = {
    _id: new mongoose.Types.ObjectId(),
    warehouseId: "WH-02",
    name: "Other Warehouse",
    location: "Other District",
    assignedManager: otherManagerId,
  };
  let fetchCalls = 0;

  await withInventoryRecord(
    {
      _id: inventoryId,
      warehouseId: warehouse,
      physicalVerifiedQuantity: null,
    },
    () => withFetch(
      async () => {
        fetchCalls += 1;
        throw new Error("FastAPI should not be called");
      },
      async () => {
        await assert.rejects(
          () => predictInventoryAnomalyForRecord(
            {
              params: { id: String(inventoryId) },
              user: { _id: new mongoose.Types.ObjectId(), role: "Admin" },
            },
            { json: (body) => body }
          ),
          (error) => error instanceof ApiError && error.statusCode === 400
        );
      }
    )
  );

  await withInventoryRecord(
    {
      _id: inventoryId,
      warehouseId: warehouse,
      physicalVerifiedQuantity: 18,
    },
    () => withFetch(
      async () => {
        fetchCalls += 1;
        throw new Error("FastAPI should not be called");
      },
      async () => {
        await assert.rejects(
          () => predictInventoryAnomalyForRecord(
            {
              params: { id: String(inventoryId) },
              user: { _id: managerId, role: "Warehouse Manager" },
            },
            { json: (body) => body }
          ),
          (error) => error instanceof ApiError && error.statusCode === 404
        );
      }
    )
  );

  assert.equal(fetchCalls, 0);
});
