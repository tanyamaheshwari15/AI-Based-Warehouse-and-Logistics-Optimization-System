import pandas as pd

from pathlib import Path


# ---------------------------------------
# 1. Paths and expected columns
# ---------------------------------------

PROJECT_DIR = Path(__file__).resolve().parent.parent
DATASET_FILE = (
    PROJECT_DIR
    / "datasets"
    / "synthetic"
    / "inventory_anomaly_dataset.csv"
)
REPORT_DIR = PROJECT_DIR / "reports"
REPORT_FILE = REPORT_DIR / "inventory_validation_report.txt"

REQUIRED_COLUMNS = [
    "recorded_quantity",
    "physical_quantity",
    "reserved_quantity",
    "damaged_quantity",
    "discrepancy",
    "discrepancy_percentage",
    "usable_quantity",
    "is_anomaly",
    "record_source"
]

QUANTITY_COLUMNS = [
    "recorded_quantity",
    "physical_quantity",
    "reserved_quantity",
    "damaged_quantity",
    "usable_quantity"
]

FEATURE_COLUMNS = [
    column
    for column in REQUIRED_COLUMNS
    if column not in ["record_source", "is_anomaly"]
]


# ---------------------------------------
# 2. Load the dataset without changing it
# ---------------------------------------

inventory_df = pd.read_csv(DATASET_FILE)

missing_columns = [
    column
    for column in REQUIRED_COLUMNS
    if column not in inventory_df.columns
]

if missing_columns:
    raise ValueError(
        "The inventory dataset is missing required columns: "
        + ", ".join(missing_columns)
    )


# ---------------------------------------
# 3. Find exact duplicate rows
# ---------------------------------------

exact_duplicate_mask = inventory_df.duplicated(keep=False)
exact_duplicate_rows = inventory_df[exact_duplicate_mask]
exact_duplicate_indices = exact_duplicate_rows.index.tolist()
exact_duplicate_labels_match = (
    exact_duplicate_rows["is_anomaly"].nunique(dropna=False) <= 1
)


# ---------------------------------------
# 4. Find duplicates using feature columns only
# ---------------------------------------

feature_duplicate_mask = inventory_df.duplicated(
    subset=FEATURE_COLUMNS,
    keep=False
)
feature_duplicate_rows = inventory_df[feature_duplicate_mask]
feature_duplicate_indices = feature_duplicate_rows.index.tolist()

feature_duplicate_label_results = []
if not feature_duplicate_rows.empty:
    feature_duplicate_groups = feature_duplicate_rows.groupby(
        FEATURE_COLUMNS,
        dropna=False
    )
    for _, duplicate_group in feature_duplicate_groups:
        indices = duplicate_group.index.tolist()
        labels = duplicate_group["is_anomaly"].tolist()
        feature_duplicate_label_results.append(
            (indices, labels, len(set(labels)) == 1)
        )

feature_duplicate_labels_match = all(
    result[2] for result in feature_duplicate_label_results
)


# ---------------------------------------
# 5. Validate labels, source, and quantities
# ---------------------------------------

valid_labels = inventory_df["is_anomaly"].isin([0, 1]).all()
synthetic_source = inventory_df["record_source"].eq("SYNTHETIC").all()

negative_quantity_mask = (
    inventory_df[QUANTITY_COLUMNS].lt(0).any(axis=1)
)
negative_quantity_rows = inventory_df[negative_quantity_mask]

reserved_exceeds_physical = (
    inventory_df["reserved_quantity"]
    > inventory_df["physical_quantity"]
)
damaged_exceeds_physical = (
    inventory_df["damaged_quantity"]
    > inventory_df["physical_quantity"]
)
usable_does_not_match = (
    inventory_df["usable_quantity"]
    != (
        inventory_df["physical_quantity"]
        - inventory_df["reserved_quantity"]
        - inventory_df["damaged_quantity"]
    ).clip(lower=0)
)
discrepancy_does_not_match = (
    inventory_df["discrepancy"]
    != (
        inventory_df["recorded_quantity"]
        - inventory_df["physical_quantity"]
    )
)

impossible_relationship_mask = (
    reserved_exceeds_physical
    | damaged_exceeds_physical
    | usable_does_not_match
    | discrepancy_does_not_match
)
impossible_relationship_rows = inventory_df[
    impossible_relationship_mask
]


# ---------------------------------------
# 6. Format clear PASS/WARNING results
# ---------------------------------------

results = []


def add_result(name, passed, details):
    """Keep each validation result consistent in the printed report."""
    status = "PASS" if passed else "WARNING"
    results.append(f"{status}: {name}\n{details}")


add_result(
    "Dataset loaded",
    True,
    f"Records: {len(inventory_df)}\nSource file: {DATASET_FILE}"
)

add_result(
    "Exact duplicate rows",
    exact_duplicate_rows.empty,
    (
        f"Duplicate row indices (zero-based): {exact_duplicate_indices}\n"
        f"Duplicate rows found: {len(exact_duplicate_rows)}\n"
        f"Complete duplicate row values:\n"
        f"{exact_duplicate_rows.to_string(index=True)}"
        if not exact_duplicate_rows.empty
        else "No exact duplicate rows found."
    )
)

add_result(
    "Exact duplicate anomaly labels",
    exact_duplicate_labels_match,
    (
        "Duplicate rows have the same is_anomaly label: "
        f"{exact_duplicate_labels_match}\n"
        f"Labels found in exact duplicate rows: "
        f"{exact_duplicate_rows['is_anomaly'].tolist()}"
        if exact_duplicate_labels_match
        else "Duplicate rows have differing is_anomaly labels."
    )
)

add_result(
    "Feature-only duplicate rows",
    feature_duplicate_rows.empty,
    (
        f"Feature columns checked: {FEATURE_COLUMNS}\n"
        f"Duplicate row indices (zero-based): {feature_duplicate_indices}"
        if not feature_duplicate_rows.empty
        else f"No feature-only duplicate rows found.\nFeature columns checked: {FEATURE_COLUMNS}"
    )
)

if feature_duplicate_label_results:
    feature_label_details = []
    for indices, labels, labels_match in feature_duplicate_label_results:
        label_status = "same label" if labels_match else "conflicting labels"
        feature_label_details.append(
            f"Indices {indices}: labels {labels} ({label_status})"
        )
    feature_label_details_text = "\n".join(feature_label_details)
else:
    feature_label_details_text = (
        "No feature-duplicate groups were found to compare."
    )

add_result(
    "Feature duplicate anomaly labels",
    feature_duplicate_labels_match,
    feature_label_details_text
)

invalid_labels = sorted(
    inventory_df.loc[
        ~inventory_df["is_anomaly"].isin([0, 1]),
        "is_anomaly"
    ].dropna().unique().tolist(),
    key=str
)
invalid_label_count = int(
    (~inventory_df["is_anomaly"].isin([0, 1])).sum()
)
add_result(
    "is_anomaly contains only 0 and 1",
    valid_labels,
    (
        "All labels are 0 or 1."
        if valid_labels
        else (
            f"Invalid label values: {invalid_labels}; "
            f"invalid/missing label rows: {invalid_label_count}"
        )
    )
)

unexpected_sources = sorted(
    inventory_df.loc[
        ~inventory_df["record_source"].eq("SYNTHETIC"),
        "record_source"
    ].dropna().astype(str).unique().tolist()
)
unexpected_source_count = int(
    (~inventory_df["record_source"].eq("SYNTHETIC")).sum()
)
add_result(
    "record_source is SYNTHETIC",
    synthetic_source,
    (
        "All records have record_source = SYNTHETIC."
        if synthetic_source
        else (
            f"Unexpected record_source values: {unexpected_sources}; "
            f"unexpected/missing source rows: {unexpected_source_count}"
        )
    )
)

if negative_quantity_rows.empty:
    negative_quantity_details = (
        f"No negative values in quantity columns: {QUANTITY_COLUMNS}"
    )
else:
    negative_quantity_details = (
        f"Rows with negative quantities (zero-based indices): "
        f"{negative_quantity_rows.index.tolist()}\n"
        f"Columns checked: {QUANTITY_COLUMNS}"
    )
add_result(
    "No negative quantities",
    negative_quantity_rows.empty,
    negative_quantity_details
)

relationship_counts = {
    "reserved_quantity > physical_quantity": int(
        reserved_exceeds_physical.sum()
    ),
    "damaged_quantity > physical_quantity": int(
        damaged_exceeds_physical.sum()
    ),
    "usable_quantity formula mismatch": int(
        usable_does_not_match.sum()
    ),
    "discrepancy formula mismatch": int(
        discrepancy_does_not_match.sum()
    )
}
relationship_details = "\n".join(
    f"{name}: {count} row(s)"
    for name, count in relationship_counts.items()
)
if not impossible_relationship_rows.empty:
    relationship_details += (
        "\nRows with at least one impossible relationship "
        f"(zero-based indices): "
        f"{impossible_relationship_rows.index.tolist()}"
    )
else:
    relationship_details += "\nNo impossible quantity relationships found."

add_result(
    "Quantity relationships",
    impossible_relationship_rows.empty,
    relationship_details
)


# ---------------------------------------
# 7. Save and print the validation report
# ---------------------------------------

REPORT_DIR.mkdir(parents=True, exist_ok=True)

report = (
    "INVENTORY DATA VALIDATION REPORT\n"
    "================================\n\n"
    "The source CSV was loaded for inspection only. No records were "
    "deleted or modified.\n\n"
    + "\n\n".join(results)
    + "\n"
)

REPORT_FILE.write_text(report, encoding="utf-8")

print(report)
print(f"Report saved to: {REPORT_FILE}")