
import pandas as pd
import numpy as np
import joblib

from pathlib import Path
from xgboost import XGBRegressor

from sklearn.compose import ColumnTransformer
from sklearn.preprocessing import OneHotEncoder
from sklearn.pipeline import Pipeline
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score

# ---------------------------------------
# 1. Paths
# ---------------------------------------

DATA_DIR = Path("datasets/processed")
MODEL_DIR = Path("models")
REPORT_DIR = Path("reports")

MODEL_DIR.mkdir(exist_ok=True)
REPORT_DIR.mkdir(exist_ok=True)

# ---------------------------------------
# 2. Load train and test data
# ---------------------------------------

train_df = pd.read_csv(DATA_DIR / "demand_train.csv")
test_df = pd.read_csv(DATA_DIR / "demand_test.csv")

print("Training records:", len(train_df))
print("Testing records:", len(test_df))

# ---------------------------------------
# 3. Define features and target
# ---------------------------------------

categorical_features = ["product_id"]

numeric_features = [
    "lag_1",
    "lag_7",
    "lag_14",
    "rolling_mean_7",
    "rolling_mean_14",
    "day_of_week",
    "month",
    "day_of_year"
]

feature_columns = categorical_features + numeric_features

target = "daily_demand"

X_train = train_df[feature_columns]
y_train = train_df[target]

X_test = test_df[feature_columns]
y_test = test_df[target]

# ---------------------------------------
# 4. Create preprocessing pipeline
# ---------------------------------------

preprocessor = ColumnTransformer(
    transformers=[
        (
            "product_encoder",
            OneHotEncoder(handle_unknown="ignore"),
            categorical_features
        ),
        (
            "numeric",
            "passthrough",
            numeric_features
        )
    ]
)

# ---------------------------------------
# 5. Create XGBoost model
# ---------------------------------------

xgb_model = XGBRegressor(
    n_estimators=300,
    max_depth=6,
    learning_rate=0.05,
    subsample=0.8,
    colsample_bytree=0.8,
    objective="reg:squarederror",
    random_state=42,
    n_jobs=-1
)

pipeline = Pipeline(
    steps=[
        ("preprocessor", preprocessor),
        ("model", xgb_model)
    ]
)

# ---------------------------------------
# 6. Train model
# ---------------------------------------

print("\nTraining XGBoost model...")

pipeline.fit(X_train, y_train)

print("Training completed!")

# ---------------------------------------
# 7. Generate predictions
# ---------------------------------------

predictions = pipeline.predict(X_test)

# Demand cannot be negative
predictions = np.maximum(predictions, 0)

# ---------------------------------------
# 8. Baseline prediction
# ---------------------------------------

baseline_predictions = np.maximum(
    test_df["lag_7"].to_numpy(),
    0
)

# ---------------------------------------
# 9. Evaluate models
# ---------------------------------------

xgb_mae = mean_absolute_error(y_test, predictions)
xgb_rmse = np.sqrt(mean_squared_error(y_test, predictions))
xgb_r2 = r2_score(y_test, predictions)

baseline_mae = mean_absolute_error(
    y_test,
    baseline_predictions
)

baseline_rmse = np.sqrt(
    mean_squared_error(y_test, baseline_predictions)
)

baseline_r2 = r2_score(y_test, baseline_predictions)

# ---------------------------------------
# 10. Save predictions
# ---------------------------------------

results = test_df.copy()

results["actual_demand"] = y_test
results["baseline_prediction"] = baseline_predictions
results["xgboost_prediction"] = predictions

results.to_csv(
    DATA_DIR / "demand_test_predictions.csv",
    index=False
)

# ---------------------------------------
# 11. Save trained model
# ---------------------------------------

joblib.dump(
    pipeline,
    MODEL_DIR / "demand_xgboost_pipeline.pkl"
)

# ---------------------------------------
# 12. Feature importance
# ---------------------------------------

feature_names = (
    pipeline.named_steps["preprocessor"]
    .get_feature_names_out()
)

importance = pipeline.named_steps["model"].feature_importances_

importance_df = pd.DataFrame({
    "feature": feature_names,
    "importance": importance
}).sort_values("importance", ascending=False)

importance_df.to_csv(
    REPORT_DIR / "demand_feature_importance.csv",
    index=False
)

# ---------------------------------------
# 13. Generate evaluation report
# ---------------------------------------

report = f"""
DEMAND FORECASTING MODEL EVALUATION
===================================

Model: XGBoost Regressor

Training records: {len(train_df)}
Testing records: {len(test_df)}

BASELINE MODEL (lag_7)
----------------------
MAE: {baseline_mae:.4f}
RMSE: {baseline_rmse:.4f}
R2: {baseline_r2:.4f}

XGBOOST MODEL
-------------
MAE: {xgb_mae:.4f}
RMSE: {xgb_rmse:.4f}
R2: {xgb_r2:.4f}

MAE improvement over baseline:
{((baseline_mae - xgb_mae) / baseline_mae * 100):.2f}%

RMSE improvement over baseline:
{((baseline_rmse - xgb_rmse) / baseline_rmse * 100):.2f}%

Evaluation:
Chronological test set.
One-day-ahead predictions using actual previous-day demand.

Saved model:
models/demand_xgboost_pipeline.pkl

Saved predictions:
datasets/processed/demand_test_predictions.csv

Saved feature importance:
reports/demand_feature_importance.csv
"""

(REPORT_DIR / "demand_model_evaluation.txt").write_text(
    report,
    encoding="utf-8"
)

print(report)
print("\nTop 10 important features:")
print(importance_df.head(10).to_string(index=False))

print("\nModel training and evaluation completed!")
