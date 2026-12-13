import ApiError from "../utils/ApiError.js";

const DEFAULT_ML_SERVICE_URL = "http://127.0.0.1:8000";
const REQUEST_TIMEOUT_MS = 10_000;

function getPredictionUrl(path) {
  const configuredBaseUrl = process.env.ML_SERVICE_URL?.trim();
  const baseUrl = (
    configuredBaseUrl || DEFAULT_ML_SERVICE_URL
  ).replace(/\/+$/, "");

  let url;
  try {
    url = new URL(`${baseUrl}${path}`);
  } catch {
    throw new ApiError(503, "The ML prediction service is unavailable.");
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new ApiError(503, "The ML prediction service is unavailable.");
  }

  return url;
}

function isValidInventoryPrediction(prediction) {
  return (
    prediction !== null &&
    typeof prediction === "object" &&
    Number.isFinite(prediction.anomaly_score) &&
    Number.isFinite(prediction.threshold) &&
    (prediction.is_anomaly === 0 || prediction.is_anomaly === 1) &&
    prediction.label === (
      prediction.is_anomaly === 1 ? "anomaly" : "normal"
    )
  );
}

function isValidDemandPrediction(prediction) {
  return (
    prediction !== null &&
    typeof prediction === "object" &&
    Number.isFinite(prediction.predicted_daily_demand) &&
    prediction.predicted_daily_demand >= 0
  );
}

async function postPrediction(path, features, isValidResponse, serviceName) {
  const url = getPredictionUrl(path);
  const controller = new AbortController();
  const timeout = setTimeout(
    () => controller.abort(),
    REQUEST_TIMEOUT_MS
  );

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json"
      },
      body: JSON.stringify(features),
      signal: controller.signal
    });

    if (!response.ok) {
      throw new ApiError(
        502,
        `The ${serviceName} service returned an unsuccessful response.`
      );
    }

    let prediction;
    try {
      prediction = await response.json();
    } catch {
      if (controller.signal.aborted) {
        throw new ApiError(
          503,
          `The ${serviceName} service timed out.`
        );
      }
      throw new ApiError(
        502,
        `The ${serviceName} service returned an invalid response.`
      );
    }

    if (!isValidResponse(prediction)) {
      throw new ApiError(
        502,
        `The ${serviceName} service returned an invalid response.`
      );
    }

    return prediction;
  } catch (error) {
    if (error instanceof ApiError) throw error;

    if (controller.signal.aborted) {
      throw new ApiError(
        503,
        `The ${serviceName} service timed out.`
      );
    }

    throw new ApiError(
      503,
      `The ${serviceName} service is unavailable.`
    );
  } finally {
    clearTimeout(timeout);
  }
}

export async function predictInventoryAnomaly(features) {
  const prediction = await postPrediction(
    "/predict/inventory-anomaly",
    features,
    isValidInventoryPrediction,
    "Inventory anomaly prediction"
  );

  return {
    anomaly_score: prediction.anomaly_score,
    threshold: prediction.threshold,
    is_anomaly: prediction.is_anomaly,
    label: prediction.label
  };
}

export async function predictDemand(features) {
  const prediction = await postPrediction(
    "/predict/demand",
    features,
    isValidDemandPrediction,
    "Demand prediction"
  );

  return {
    predicted_daily_demand: prediction.predicted_daily_demand
  };
}
