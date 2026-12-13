import logging
import math
from contextlib import asynccontextmanager
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from fastapi import FastAPI, HTTPException, Request
from pydantic import BaseModel, ConfigDict, Field, StrictInt


PROJECT_ROOT = Path(__file__).resolve().parents[1]
DEMAND_MODEL_PATH = (
    PROJECT_ROOT / "models" / "demand_xgboost_pipeline.pkl"
)
INVENTORY_MODEL_PATH = (
    PROJECT_ROOT / "models" / "inventory_isolation_forest.pkl"
)

DEMAND_REQUEST_FIELDS = [
    "product_id",
    "lag_1",
    "lag_7",
    "lag_14",
    "rolling_mean_7",
    "rolling_mean_14",
    "day_of_week",
    "month",
    "day_of_year"
]

INVENTORY_BASE_FIELDS = [
    "recorded_quantity",
    "physical_quantity",
    "reserved_quantity",
    "damaged_quantity"
]
INVENTORY_DERIVED_FIELDS = [
    "discrepancy",
    "discrepancy_percentage",
    "usable_quantity"
]
INVENTORY_EXPECTED_FEATURES = (
    set(INVENTORY_BASE_FIELDS + INVENTORY_DERIVED_FIELDS)
)

logger = logging.getLogger(__name__)


class DemandRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    product_id: StrictInt | None
    lag_1: float | None = Field(allow_inf_nan=False)
    lag_7: float | None = Field(allow_inf_nan=False)
    lag_14: float | None = Field(allow_inf_nan=False)
    rolling_mean_7: float | None = Field(allow_inf_nan=False)
    rolling_mean_14: float | None = Field(allow_inf_nan=False)
    day_of_week: int | None = Field(strict=True, ge=0, le=6)
    month: int | None = Field(strict=True, ge=1, le=12)
    day_of_year: int | None = Field(strict=True, ge=1, le=366)


class InventoryAnomalyRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    recorded_quantity: float = Field(ge=0, allow_inf_nan=False)
    physical_quantity: float = Field(ge=0, allow_inf_nan=False)
    reserved_quantity: float = Field(ge=0, allow_inf_nan=False)
    damaged_quantity: float = Field(ge=0, allow_inf_nan=False)


def load_demand_artifact():
    """Load and validate the saved demand pipeline and its input schema."""
    model = joblib.load(DEMAND_MODEL_PATH)
    feature_names = getattr(model, "feature_names_in_", None)

    if not callable(getattr(model, "predict", None)):
        raise TypeError("Demand artifact does not expose predict().")
    if feature_names is None:
        raise ValueError(
            "Demand artifact does not contain saved input feature names."
        )

    feature_columns = list(feature_names)
    if (
        len(feature_columns) != len(DEMAND_REQUEST_FIELDS)
        or set(feature_columns) != set(DEMAND_REQUEST_FIELDS)
    ):
        raise ValueError(
            "Demand artifact feature names do not match the API request schema."
        )

    return model, feature_columns


def load_inventory_artifact():
    """Load and validate the saved Isolation Forest bundle."""
    bundle = joblib.load(INVENTORY_MODEL_PATH)
    if not isinstance(bundle, dict):
        raise TypeError("Inventory artifact must be a dictionary.")

    required_keys = {"model", "threshold", "feature_columns"}
    if not required_keys.issubset(bundle):
        missing_keys = sorted(required_keys - set(bundle))
        raise ValueError(
            f"Inventory artifact is missing keys: {missing_keys}"
        )

    model = bundle["model"]
    if not callable(getattr(model, "score_samples", None)):
        raise TypeError(
            "Inventory artifact model does not expose score_samples()."
        )

    feature_columns = list(bundle["feature_columns"])
    if (
        len(feature_columns) != len(INVENTORY_EXPECTED_FEATURES)
        or set(feature_columns) != INVENTORY_EXPECTED_FEATURES
    ):
        raise ValueError(
            "Inventory artifact feature columns do not match the API schema."
        )

    model_feature_names = getattr(model, "feature_names_in_", None)
    if (
        model_feature_names is not None
        and list(model_feature_names) != feature_columns
    ):
        raise ValueError(
            "Inventory model feature order does not match the saved bundle."
        )

    threshold = float(bundle["threshold"])
    if not math.isfinite(threshold):
        raise ValueError("Inventory artifact threshold must be finite.")

    return model, threshold, feature_columns


@asynccontextmanager
async def lifespan(application: FastAPI):
    """Load both trusted local artifacts once during application startup."""
    application.state.demand_model = None
    application.state.demand_feature_columns = []
    application.state.demand_model_loaded = False
    application.state.inventory_model = None
    application.state.inventory_threshold = None
    application.state.inventory_feature_columns = []
    application.state.inventory_model_loaded = False

    try:
        (
            application.state.demand_model,
            application.state.demand_feature_columns
        ) = load_demand_artifact()
        application.state.demand_model_loaded = True
        logger.info("Loaded demand model from %s", DEMAND_MODEL_PATH)
    except Exception:
        logger.exception("Failed to load demand model from %s", DEMAND_MODEL_PATH)

    try:
        (
            application.state.inventory_model,
            application.state.inventory_threshold,
            application.state.inventory_feature_columns
        ) = load_inventory_artifact()
        application.state.inventory_model_loaded = True
        logger.info("Loaded inventory model from %s", INVENTORY_MODEL_PATH)
    except Exception:
        logger.exception(
            "Failed to load inventory model from %s",
            INVENTORY_MODEL_PATH
        )

    application.state.models_loaded = (
        application.state.demand_model_loaded
        and application.state.inventory_model_loaded
    )
    yield


app = FastAPI(
    title="Logistics ML Inference API",
    lifespan=lifespan
)

# Initialize health state before startup, including in ASGI tooling that
# inspects the application without entering its lifespan context.
app.state.demand_model = None
app.state.demand_feature_columns = []
app.state.demand_model_loaded = False
app.state.inventory_model = None
app.state.inventory_threshold = None
app.state.inventory_feature_columns = []
app.state.inventory_model_loaded = False
app.state.models_loaded = False


@app.get("/health")
def health():
    """Report service and model-loading status."""
    models_loaded = (
        app.state.demand_model_loaded
        and app.state.inventory_model_loaded
    )
    return {
        "status": "ok" if models_loaded else "degraded",
        "models_loaded": models_loaded,
        "demand_model_loaded": app.state.demand_model_loaded,
        "inventory_model_loaded": app.state.inventory_model_loaded
    }


@app.post("/predict/demand")
def predict_demand(payload: DemandRequest, request: Request):
    """Predict non-negative daily demand for one product."""
    if not request.app.state.demand_model_loaded:
        raise HTTPException(
            status_code=500,
            detail="Demand model is unavailable."
        )

    try:
        request_values = payload.model_dump()
        ordered_values = {
            column: (
                np.nan
                if request_values[column] is None
                else request_values[column]
            )
            for column in request.app.state.demand_feature_columns
        }
        feature_frame = pd.DataFrame(
            [ordered_values],
            columns=request.app.state.demand_feature_columns
        )

        raw_prediction = request.app.state.demand_model.predict(feature_frame)
        if len(raw_prediction) != 1 or not math.isfinite(
            float(raw_prediction[0])
        ):
            raise ValueError("Demand model returned an invalid prediction.")

        # Match the non-negative clamp applied after predict() during training.
        prediction = float(np.maximum(raw_prediction[0], 0))
        return {"predicted_daily_demand": prediction}
    except Exception as error:
        logger.exception("Demand prediction failed.")
        raise HTTPException(
            status_code=500,
            detail="Demand prediction failed."
        ) from error


@app.post("/predict/inventory-anomaly")
def predict_inventory_anomaly(
    payload: InventoryAnomalyRequest,
    request: Request
):
    """Score one inventory observation using the saved threshold."""
    if not request.app.state.inventory_model_loaded:
        raise HTTPException(
            status_code=500,
            detail="Inventory anomaly model is unavailable."
        )

    try:
        recorded = payload.recorded_quantity
        physical = payload.physical_quantity
        reserved = payload.reserved_quantity
        damaged = payload.damaged_quantity

        discrepancy = recorded - physical
        discrepancy_percentage = (
            0.0 if physical == 0 else discrepancy / physical * 100
        )
        usable_quantity = max(0.0, physical - reserved - damaged)

        feature_values = {
            "recorded_quantity": recorded,
            "physical_quantity": physical,
            "reserved_quantity": reserved,
            "damaged_quantity": damaged,
            "discrepancy": discrepancy,
            "discrepancy_percentage": discrepancy_percentage,
            "usable_quantity": usable_quantity
        }
        if not all(math.isfinite(value) for value in feature_values.values()):
            raise HTTPException(
                status_code=422,
                detail="Calculated inventory features must be finite."
            )

        feature_frame = pd.DataFrame(
            [[feature_values[column]
              for column in request.app.state.inventory_feature_columns]],
            columns=request.app.state.inventory_feature_columns
        )
        score = float(
            request.app.state.inventory_model.score_samples(feature_frame)[0]
        )
        threshold = float(request.app.state.inventory_threshold)

        # Preserve the strict comparison used by the training evaluation.
        is_anomaly = int(score < threshold)
        return {
            "anomaly_score": score,
            "threshold": threshold,
            "is_anomaly": is_anomaly,
            "label": "anomaly" if is_anomaly else "normal"
        }
    except HTTPException:
        raise
    except Exception as error:
        logger.exception("Inventory anomaly prediction failed.")
        raise HTTPException(
            status_code=500,
            detail="Inventory anomaly prediction failed."
        ) from error
