import assert from "node:assert/strict";
import http from "node:http";
import { once } from "node:events";
import express from "express";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import test from "node:test";
import Inventory from "../src/models/Inventory.js";
import Order from "../src/models/Order.js";
import User from "../src/models/User.js";
import {
  forecastInventoryDemand
} from "../src/controllers/mlController.js";
import { predictDemand } from "../src/services/fastApiClient.js";
import errorHandler from "../src/middleware/errorMiddleware.js";
import mlRoutes from "../src/routes/mlRoutes.js";
import ApiError from "../src/utils/ApiError.js";

const DAY_IN_MILLISECONDS = 24 * 60 * 60 * 1000;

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

async function withEnvironment(name, value, operation) {
  const originalValue = process.env[name];
  if (value === undefined) {
    delete process.env[name];
  } else {
    process.env[name] = value;
  }

  try {
    return await operation();
  } finally {
    if (originalValue === undefined) {
      delete process.env[name];
    } else {
      process.env[name] = originalValue;
    }
  }
}

async function withInventoryRecord(record, operation) {
  const originalFindById = Inventory.findById;
  Inventory.findById = () => ({
    populate: async () => record
  });

  try {
    return await operation();
  } finally {
    Inventory.findById = originalFindById;
  }
}

async function withOrderHistory(history, operation, onAggregate) {
  const originalAggregate = Order.aggregate;
  Order.aggregate = async (pipeline) => {
    if (onAggregate) onAggregate(pipeline);
    return [history];
  };

  try {
    return await operation();
  } finally {
    Order.aggregate = originalAggregate;
  }
}

function makeDemandHistory() {
  const now = new Date();
  const forecastDate = new Date(Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate()
  ));
  const historyStart = new Date(
    forecastDate.getTime() - 14 * DAY_IN_MILLISECONDS
  );
  const daily = [];

  for (let daysAgo = 14; daysAgo >= 1; daysAgo -= 1) {
    const date = new Date(
      forecastDate.getTime() - daysAgo * DAY_IN_MILLISECONDS
    );
    daily.push({
      _id: date.toISOString().slice(0, 10),
      dailyDemand: 15 - daysAgo
    });
  }

  return {
    bounds: [{
      firstOrderAt: historyStart,
      lastOrderAt: new Date(forecastDate.getTime() - 12 * 60 * 60 * 1000)
    }],
    daily
  };
}

function createInventoryRecord(warehouse) {
  return {
    _id: new mongoose.Types.ObjectId(),
    SKU: "TEST-SKU",
    productName: "Mock test product",
    warehouseId: warehouse
  };
}

test("demand client posts to the demand endpoint and validates its response", async () => {
  const features = {
    product_id: 19,
    lag_1: 14,
    lag_7: 8,
    lag_14: 1,
    rolling_mean_7: 11,
    rolling_mean_14: 7.5,
    day_of_week: 0,
    month: 1,
    day_of_year: 1
  };
  let capturedUrl;
  let capturedPayload;

  const result = await withFetch(
    async (url, options) => {
      capturedUrl = String(url);
      capturedPayload = JSON.parse(options.body);
      return {
        ok: true,
        json: async () => ({ predicted_daily_demand: 12.5 })
      };
    },
    () => predictDemand(features),
    "http://ml-service.test:8000/"
  );

  assert.equal(capturedUrl, "http://ml-service.test:8000/predict/demand");
  assert.deepEqual(capturedPayload, features);
  assert.deepEqual(result, { predicted_daily_demand: 12.5 });

  await withFetch(
    async () => ({
      ok: true,
      json: async () => ({ predicted_daily_demand: "not-a-number" })
    }),
    async () => {
      await assert.rejects(
        () => predictDemand(features),
        (error) => error instanceof ApiError && error.statusCode === 502
      );
    }
  );
});

test("demand controller builds features from the prior 14 UTC days", async () => {
  const managerId = new mongoose.Types.ObjectId();
  const warehouse = {
    _id: new mongoose.Types.ObjectId(),
    warehouseId: "WH-TEST",
    name: "Mock warehouse",
    location: "Test location",
    assignedManager: managerId
  };
  const inventory = createInventoryRecord(warehouse);
  const history = makeDemandHistory();
  let capturedPayload;
  let responseBody;
  let capturedPipeline;

  // This mapping exists only in this mock test; it is not a production SKU mapping.
  await withEnvironment(
    "ML_PRODUCT_ID_MAP",
    JSON.stringify({ "TEST-SKU": 19 }),
    () => withInventoryRecord(
      inventory,
      () => withOrderHistory(
        history,
        () => withFetch(
          async (_url, options) => {
            capturedPayload = JSON.parse(options.body);
            return {
              ok: true,
              json: async () => ({ predicted_daily_demand: 12.5 })
            };
          },
          async () => {
            await forecastInventoryDemand(
              {
                params: { id: String(inventory._id) },
                user: { _id: managerId, role: "Warehouse Manager" }
              },
              {
                json(body) {
                  responseBody = body;
                  return body;
                }
              }
            );
          },
          "http://127.0.0.1:8000"
        ),
        (pipeline) => {
          capturedPipeline = pipeline;
        }
      )
    )
  );

  const today = new Date();
  const forecastDate = new Date(Date.UTC(
    today.getUTCFullYear(),
    today.getUTCMonth(),
    today.getUTCDate()
  ));
  const dayOfYear = Math.floor(
    (forecastDate.getTime() - Date.UTC(forecastDate.getUTCFullYear(), 0, 1)) /
      DAY_IN_MILLISECONDS
  ) + 1;

  assert.deepEqual(Object.keys(capturedPayload), [
    "product_id",
    "lag_1",
    "lag_7",
    "lag_14",
    "rolling_mean_7",
    "rolling_mean_14",
    "day_of_week",
    "month",
    "day_of_year"
  ]);
  assert.deepEqual(capturedPayload, {
    product_id: 19,
    lag_1: 14,
    lag_7: 8,
    lag_14: 1,
    rolling_mean_7: 11,
    rolling_mean_14: 7.5,
    day_of_week: (forecastDate.getUTCDay() + 6) % 7,
    month: forecastDate.getUTCMonth() + 1,
    day_of_year: dayOfYear
  });
  assert.equal(capturedPipeline[0].$match.SKU, "TEST-SKU");
  assert.equal(
    String(capturedPipeline[0].$match.assignedWarehouse),
    String(warehouse._id)
  );
  assert.equal(responseBody.data.predicted_daily_demand, 12.5);
  assert.equal(
    responseBody.data.forecast_date,
    forecastDate.toISOString().slice(0, 10)
  );
});

test("demand controller returns a safe error when FastAPI fails", async () => {
  const managerId = new mongoose.Types.ObjectId();
  const warehouse = {
    _id: new mongoose.Types.ObjectId(),
    assignedManager: managerId
  };
  const inventory = createInventoryRecord(warehouse);

  await withEnvironment(
    "ML_PRODUCT_ID_MAP",
    JSON.stringify({ "TEST-SKU": 19 }),
    () => withInventoryRecord(
      inventory,
      () => withOrderHistory(
        makeDemandHistory(),
        () => withFetch(
          async () => ({
            ok: false,
            status: 500,
            json: async () => ({ detail: "private ML service detail" })
          }),
          async () => {
            await assert.rejects(
              () => forecastInventoryDemand(
                {
                  params: { id: String(inventory._id) },
                  user: { _id: managerId, role: "Warehouse Manager" }
                },
                { json: (body) => body }
              ),
              (error) =>
                error instanceof ApiError &&
                error.statusCode === 502 &&
                !error.message.includes("private ML service detail")
            );
          }
        )
      )
    )
  );
});

test("demand controller fails closed for missing mappings and insufficient history", async () => {
  const managerId = new mongoose.Types.ObjectId();
  const warehouse = {
    _id: new mongoose.Types.ObjectId(),
    assignedManager: managerId
  };
  const inventory = createInventoryRecord(warehouse);
  let fetchCalls = 0;

  await withEnvironment(
    "ML_PRODUCT_ID_MAP",
    undefined,
    () => withInventoryRecord(inventory, async () => {
      await assert.rejects(
        () => forecastInventoryDemand(
          {
            params: { id: String(inventory._id) },
            user: { _id: managerId, role: "Warehouse Manager" }
          },
          { json: (body) => body }
        ),
        (error) => error instanceof ApiError && error.statusCode === 400
      );
    })
  );

  await withEnvironment(
    "ML_PRODUCT_ID_MAP",
    JSON.stringify({ "OTHER-SKU": 19 }),
    () => withInventoryRecord(
      inventory,
      () => withOrderHistory(makeDemandHistory(), () => withFetch(
        async () => {
          fetchCalls += 1;
          throw new Error("FastAPI should not be called");
        },
        async () => {
          await assert.rejects(
            () => forecastInventoryDemand(
              {
                params: { id: String(inventory._id) },
                user: { _id: managerId, role: "Warehouse Manager" }
              },
              { json: (body) => body }
            ),
            (error) => error instanceof ApiError && error.statusCode === 400
          );
        }
      ))
    )
  );

  await withEnvironment(
    "ML_PRODUCT_ID_MAP",
    JSON.stringify({ "TEST-SKU": 19 }),
    () => withInventoryRecord(
      inventory,
      () => withOrderHistory({ bounds: [], daily: [] }, () => withFetch(
        async () => {
          fetchCalls += 1;
          throw new Error("FastAPI should not be called");
        },
        async () => {
          await assert.rejects(
            () => forecastInventoryDemand(
              {
                params: { id: String(inventory._id) },
                user: { _id: managerId, role: "Warehouse Manager" }
              },
              { json: (body) => body }
            ),
            (error) => error instanceof ApiError && error.statusCode === 400
          );
        }
      ))
    )
  );

  assert.equal(fetchCalls, 0);
});

function postRequest(port, path, token) {
  return new Promise((resolve, reject) => {
    const headers = {};
    if (token) headers.authorization = `Bearer ${token}`;
    const request = http.request(
      {
        host: "127.0.0.1",
        port,
        path,
        method: "POST",
        headers
      },
      (response) => {
        const chunks = [];
        response.on("data", (chunk) => chunks.push(chunk));
        response.on("end", () => {
          resolve({
            statusCode: response.statusCode,
            body: JSON.parse(Buffer.concat(chunks).toString("utf8"))
          });
        });
      }
    );
    request.on("error", reject);
    request.end();
  });
}

test("demand route requires authentication and rejects customer accounts", async () => {
  const app = express();
  app.use("/api/ml", mlRoutes);
  app.use(errorHandler);
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");

  const originalJwtSecret = process.env.JWT_SECRET;
  const originalFindById = User.findById;
  const secret = "test-only-jwt-secret";
  process.env.JWT_SECRET = secret;
  User.findById = async () => ({
    role: "Customer",
    accountStatus: "Active"
  });

  try {
    const port = server.address().port;
    const unauthenticated = await postRequest(
      port,
      "/api/ml/inventory/test-id/demand-forecast"
    );
    const customerToken = jwt.sign({ sub: "test-customer" }, secret);
    const customer = await postRequest(
      port,
      "/api/ml/inventory/test-id/demand-forecast",
      customerToken
    );

    assert.equal(unauthenticated.statusCode, 401);
    assert.equal(customer.statusCode, 403);
  } finally {
    User.findById = originalFindById;
    if (originalJwtSecret === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = originalJwtSecret;
    }
    await new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
  }
});
