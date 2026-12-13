import joblib
import numpy as np
import pandas as pd

from pathlib import Path
from sklearn.ensemble import IsolationForest
from sklearn.metrics import (
    accuracy_score,
    classification_report,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score
)
from sklearn.model_selection import train_test_split


# ---------------------------------------
# 1. Paths and model settings
# ---------------------------------------

PROJECT_DIR = Path(__file__).resolve().parent.parent
DATASET_FILE = (
    PROJECT_DIR
    / "datasets"
    / "synthetic"
    / "inventory_anomaly_dataset.csv"
)
PROCESSED_DIR = PROJECT_DIR / "datasets" / "processed"
MODEL_DIR = PROJECT_DIR / "models"
REPORT_DIR = PROJECT_DIR / "reports"

PREDICTIONS_FILE = (
    PROCESSED_DIR / "inventory_anomaly_test_predictions.csv"
)
MODEL_FILE = MODEL_DIR / "inventory_isolation_forest.pkl"
REPORT_FILE = REPORT_DIR / "inventory_anomaly_model_evaluation.txt"

FEATURE_COLUMNS = [
    "recorded_quantity",
    "physical_quantity",
    "reserved_quantity",
    "damaged_quantity",
    "discrepancy",
    "discrepancy_percentage",
    "usable_quantity"
]
TARGET_COLUMN = "is_anomaly"
REQUIRED_COLUMNS = FEATURE_COLUMNS + [
    TARGET_COLUMN,
    "record_source"
]

RANDOM_STATE = 42
TEST_SIZE = 0.20
THRESHOLD_PERCENTILE = 1


# ---------------------------------------
# 2. Load and validate the source dataset
# ---------------------------------------

if not DATASET_FILE.is_file():
    raise FileNotFoundError(
        f"Inventory dataset was not found: {DATASET_FILE}"
    )

source_df = pd.read_csv(DATASET_FILE)

missing_columns = [
    column
    for column in REQUIRED_COLUMNS
    if column not in source_df.columns
]
if missing_columns:
    raise ValueError(
        "Inventory dataset is missing required columns: "
        + ", ".join(missing_columns)
    )


# ---------------------------------------
# 3. Remove exact duplicates in memory only
# ---------------------------------------

model_df = source_df.copy()
duplicate_count = int(model_df.duplicated().sum())
model_df = model_df.drop_duplicates().copy()

print("Exact duplicate rows removed from modelling copy:", duplicate_count)
print("Original CSV remains unchanged.")

if not model_df[TARGET_COLUMN].isin([0, 1]).all():
    raise ValueError(
        "The is_anomaly column must contain only binary labels 0 and 1."
    )

features = model_df[FEATURE_COLUMNS].apply(
    pd.to_numeric,
    errors="coerce"
)
invalid_feature_mask = (
    features.isna().any(axis=1)
    | ~np.isfinite(features.to_numpy(dtype=float)).all(axis=1)
)
if invalid_feature_mask.any():
    raise ValueError(
        f"Found {int(invalid_feature_mask.sum())} rows with missing, "
        "non-numeric, or infinite feature values."
    )

labels = model_df[TARGET_COLUMN].astype(int)
if labels.nunique() != 2:
    raise ValueError(
        "Training and ROC-AUC evaluation require both label classes "
        "(0=normal and 1=anomaly)."
    )


# ---------------------------------------
# 4. Create stratified training and test splits
# ---------------------------------------

X_train, X_test, y_train, y_test = train_test_split(
    features,
    labels,
    test_size=TEST_SIZE,
    random_state=RANDOM_STATE,
    stratify=labels
)

normal_training_mask = y_train == 0
X_train_normal = X_train.loc[normal_training_mask]

if X_train_normal.empty:
    raise ValueError(
        "The training split contains no normal records to fit Isolation Forest."
    )

print("Training records:", len(X_train))
print("Testing records:", len(X_test))
print("Normal training records:", len(X_train_normal))


# ---------------------------------------
# 5. Fit Isolation Forest on normal records only
# ---------------------------------------

# Isolation Forest learns the expected pattern of normal inventory.
# Including injected anomalies here would teach the model that some
# abnormal patterns are part of normal behaviour.
model = IsolationForest(
    n_estimators=300,
    random_state=RANDOM_STATE,
    contamination="auto"
)
model.fit(X_train_normal)


# ---------------------------------------
# 6. Set threshold without using test labels
# ---------------------------------------

# score_samples returns lower values for more anomalous observations.
# The 1st percentile of normal-training scores defines the anomaly cutoff.
normal_training_scores = model.score_samples(X_train_normal)
threshold = float(
    np.percentile(normal_training_scores, THRESHOLD_PERCENTILE)
)

test_scores = model.score_samples(X_test)
test_predictions = (test_scores < threshold).astype(int)


# ---------------------------------------
# 7. Evaluate predictions on the held-out test split
# ---------------------------------------

precision = precision_score(
    y_test,
    test_predictions,
    zero_division=0
)
recall = recall_score(
    y_test,
    test_predictions,
    zero_division=0
)
f1 = f1_score(
    y_test,
    test_predictions,
    zero_division=0
)
accuracy = accuracy_score(y_test, test_predictions)
roc_auc = roc_auc_score(y_test, -test_scores)
confusion = confusion_matrix(
    y_test,
    test_predictions,
    labels=[0, 1]
)
class_report = classification_report(
    y_test,
    test_predictions,
    labels=[0, 1],
    target_names=["Normal (0)", "Anomaly (1)"],
    zero_division=0
)

print("\nEvaluation metrics:")
print(f"Precision: {precision:.4f}")
print(f"Recall:    {recall:.4f}")
print(f"F1-score:  {f1:.4f}")
print(f"Accuracy:  {accuracy:.4f}")
print(f"ROC-AUC:   {roc_auc:.4f}")
print("\nConfusion matrix (rows=actual, columns=predicted; labels [0, 1]):")
print(confusion)
print("\nClassification report:")
print(class_report)


# ---------------------------------------
# 8. Save test predictions and model
# ---------------------------------------

PROCESSED_DIR.mkdir(parents=True, exist_ok=True)
MODEL_DIR.mkdir(parents=True, exist_ok=True)
REPORT_DIR.mkdir(parents=True, exist_ok=True)

test_output = model_df.loc[X_test.index].copy()
test_output["anomaly_score"] = test_scores
test_output["predicted_anomaly"] = test_predictions
test_output["anomaly_threshold"] = threshold
test_output.to_csv(PREDICTIONS_FILE, index=False)

# Store the model and its decision threshold together for later inference.
joblib.dump(
    {
        "model": model,
        "threshold": threshold,
        "feature_columns": FEATURE_COLUMNS
    },
    MODEL_FILE
)


# ---------------------------------------
# 9. Write the evaluation report
# ---------------------------------------

report = f"""
INVENTORY ANOMALY MODEL EVALUATION
==================================

Model: Isolation Forest
Dataset source: {DATASET_FILE}
Original dataset records: {len(source_df)}
Exact duplicate rows removed from in-memory modelling copy: {duplicate_count}
Records used after duplicate removal: {len(model_df)}

Feature columns:
{", ".join(FEATURE_COLUMNS)}

Target column: {TARGET_COLUMN}
Training split size: {len(X_train)}
Testing split size: {len(X_test)}
Normal records used to fit the model: {len(X_train_normal)}

Model settings:
n_estimators: 300
random_state: {RANDOM_STATE}
contamination: auto

Threshold:
Score type: score_samples (lower scores indicate more anomalous records)
Threshold rule: {THRESHOLD_PERCENTILE}st percentile of scores from normal training records
Threshold value: {threshold:.10f}
Test prediction rule: anomaly when test score < threshold
Test labels were not used to select the threshold.

Evaluation metrics on the held-out test split:
Precision: {precision:.4f}
Recall: {recall:.4f}
F1-score: {f1:.4f}
Accuracy: {accuracy:.4f}
ROC-AUC (using negative anomaly scores): {roc_auc:.4f}

Confusion matrix (rows=actual, columns=predicted; labels [0, 1]):
{confusion}

Classification report:
{class_report}

Interpretation and limitations:
This is an experimental evaluation on a synthetic dataset. It does not
represent or establish real warehouse or customer inventory performance.
The source dataset was read without modification. Exact duplicate removal
was applied only to the in-memory modelling copy. No database connection
was made and no synthetic records were inserted into MongoDB.

Saved model and threshold:
{MODEL_FILE}

Saved test predictions:
{PREDICTIONS_FILE}
"""

REPORT_FILE.write_text(report, encoding="utf-8")

print("\n" + report)
print("Inventory anomaly model training and evaluation completed.")
print("Saved model and threshold:", MODEL_FILE)
print("Saved test predictions:", PREDICTIONS_FILE)
print("Saved evaluation report:", REPORT_FILE)
