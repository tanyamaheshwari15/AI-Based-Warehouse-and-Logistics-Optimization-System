import pandas as pd
import numpy as np

from pathlib import Path


# ---------------------------------------
# 1. Fixed settings
# ---------------------------------------

RANDOM_SEED = 42
TOTAL_RECORDS = 5000
ANOMALY_COUNT = 250
NORMAL_COUNT = TOTAL_RECORDS - ANOMALY_COUNT

np.random.seed(RANDOM_SEED)


# ---------------------------------------
# 2. Paths
# ---------------------------------------

PROJECT_DIR = Path(__file__).resolve().parent.parent
DATASET_DIR = PROJECT_DIR / "datasets" / "synthetic"
REPORT_DIR = PROJECT_DIR / "reports"

DATASET_DIR.mkdir(parents=True, exist_ok=True)
REPORT_DIR.mkdir(parents=True, exist_ok=True)

DATASET_FILE = DATASET_DIR / "inventory_anomaly_dataset.csv"
REPORT_FILE = REPORT_DIR / "inventory_anomaly_generation_report.txt"


# ---------------------------------------
# 3. Generate normal inventory scenarios
# ---------------------------------------

normal_physical = np.random.randint(20, 1001, size=NORMAL_COUNT)

# Normal recorded quantities are close to physical stock.
recorded_noise = np.random.normal(0, 8, size=NORMAL_COUNT)
normal_recorded = np.maximum(
    0,
    np.rint(normal_physical + recorded_noise).astype(int)
)

# Reserved and damaged stock are realistic portions of physical stock.
normal_reserved = np.rint(
    normal_physical * np.random.uniform(0.05, 0.25, size=NORMAL_COUNT)
).astype(int)

normal_damaged = np.rint(
    normal_physical * np.random.uniform(0.02, 0.12, size=NORMAL_COUNT)
).astype(int)

# Keep the normal quantity relationships valid.
normal_reserved = np.minimum(normal_reserved, normal_physical)
normal_damaged = np.minimum(normal_damaged, normal_physical)

normal_discrepancy = normal_recorded - normal_physical
normal_discrepancy_percentage = np.where(
    normal_physical == 0,
    0.0,
    (normal_discrepancy / normal_physical) * 100
)

normal_usable = np.maximum(
    0,
    normal_physical - normal_reserved - normal_damaged
)


# ---------------------------------------
# 4. Generate anomalous inventory scenarios
# ---------------------------------------

anomaly_physical = np.random.randint(20, 1001, size=ANOMALY_COUNT)
anomaly_recorded = anomaly_physical.copy()
anomaly_reserved = np.rint(
    anomaly_physical * np.random.uniform(0.05, 0.30, size=ANOMALY_COUNT)
).astype(int)
anomaly_damaged = np.rint(
    anomaly_physical * np.random.uniform(0.02, 0.15, size=ANOMALY_COUNT)
).astype(int)

# Divide anomalies into different clearly injected patterns.
pattern_indices = np.array_split(
    np.arange(ANOMALY_COUNT),
    3
)

# Pattern 1: unusually large discrepancies.
large_discrepancy_indices = pattern_indices[0]
for index in large_discrepancy_indices:
    physical = anomaly_physical[index]
    if np.random.rand() < 0.5:
        anomaly_recorded[index] = 0
    else:
        anomaly_recorded[index] = physical * np.random.randint(2, 6)

# Pattern 2: impossible quantity relationships.
impossible_indices = pattern_indices[1]
for index in impossible_indices:
    physical = anomaly_physical[index]
    anomaly_reserved[index] = int(
        physical * np.random.uniform(1.10, 2.00)
    )
    anomaly_damaged[index] = int(
        physical * np.random.uniform(1.10, 1.80)
    )

# Pattern 3: unusually high damaged stock.
high_damaged_indices = pattern_indices[2]
for index in high_damaged_indices:
    physical = anomaly_physical[index]
    anomaly_damaged[index] = int(
        physical * np.random.uniform(0.60, 0.95)
    )

anomaly_discrepancy = anomaly_recorded - anomaly_physical
anomaly_discrepancy_percentage = np.where(
    anomaly_physical == 0,
    0.0,
    (anomaly_discrepancy / anomaly_physical) * 100
)

anomaly_usable = np.maximum(
    0,
    anomaly_physical - anomaly_reserved - anomaly_damaged
)


# ---------------------------------------
# 5. Combine normal and anomalous records
# ---------------------------------------

normal_df = pd.DataFrame({
    "recorded_quantity": normal_recorded,
    "physical_quantity": normal_physical,
    "reserved_quantity": normal_reserved,
    "damaged_quantity": normal_damaged,
    "discrepancy": normal_discrepancy,
    "discrepancy_percentage": normal_discrepancy_percentage,
    "usable_quantity": normal_usable,
    "is_anomaly": np.zeros(NORMAL_COUNT, dtype=int),
    "record_source": "SYNTHETIC"
})

anomaly_df = pd.DataFrame({
    "recorded_quantity": anomaly_recorded,
    "physical_quantity": anomaly_physical,
    "reserved_quantity": anomaly_reserved,
    "damaged_quantity": anomaly_damaged,
    "discrepancy": anomaly_discrepancy,
    "discrepancy_percentage": anomaly_discrepancy_percentage,
    "usable_quantity": anomaly_usable,
    "is_anomaly": np.ones(ANOMALY_COUNT, dtype=int),
    "record_source": "SYNTHETIC"
})

inventory_df = pd.concat(
    [normal_df, anomaly_df],
    ignore_index=True
)

# Shuffle the rows while preserving reproducibility.
inventory_df = inventory_df.sample(
    frac=1,
    random_state=RANDOM_SEED
).reset_index(drop=True)

inventory_df.to_csv(DATASET_FILE, index=False)


# ---------------------------------------
# 6. Beginner-friendly dataset explanation
# ---------------------------------------

quantity_columns = [
    "recorded_quantity",
    "physical_quantity",
    "reserved_quantity",
    "damaged_quantity",
    "discrepancy",
    "discrepancy_percentage",
    "usable_quantity"
]

total_records = len(inventory_df)
normal_records = int((inventory_df["is_anomaly"] == 0).sum())
anomaly_records = int((inventory_df["is_anomaly"] == 1).sum())
missing_values = int(inventory_df.isna().sum().sum())
duplicate_records = int(inventory_df.duplicated().sum())

print("Inventory anomaly dataset summary")
print("--------------------------------")
print("Total records:", total_records)
print("Normal records:", normal_records)
print("Anomaly records:", anomaly_records)
print("Missing values:", missing_values)
print("Duplicate records:", duplicate_records)

print("\nMinimum and maximum quantity values:")
for column in quantity_columns:
    minimum = inventory_df[column].min()
    maximum = inventory_df[column].max()
    print(
        f"{column}: minimum={minimum:.2f}, maximum={maximum:.2f}"
    )


# ---------------------------------------
# 7. Generate the text report
# ---------------------------------------

quantity_ranges = "\n".join([
    f"{column}: min={inventory_df[column].min():.2f}, "
    f"max={inventory_df[column].max():.2f}"
    for column in quantity_columns
])

report = f"""
INVENTORY ANOMALY DATASET GENERATION REPORT
============================================

Purpose:
This is a clearly synthetic experimental dataset for future inventory
anomaly detection work. It must not be inserted into MongoDB or into
the live customer inventory catalogue.

Generation settings:
Random seed: {RANDOM_SEED}
Total records: {total_records}
Normal records: {normal_records} ({normal_records / total_records * 100:.2f}%)
Anomaly records: {anomaly_records} ({anomaly_records / total_records * 100:.2f}%)

Normal generation rules:
- Physical quantity: random integer between 20 and 1000.
- Recorded quantity: physical quantity with a small random Gaussian noise.
- Reserved quantity: 5% to 25% of physical quantity.
- Damaged quantity: 2% to 12% of physical quantity.
- Reserved and damaged quantities are both capped at physical quantity.
- Usable quantity = physical - reserved - damaged.

Anomaly generation rules:
1. Large discrepancies:
   Recorded quantity is zero or 2 to 5 times physical quantity.

2. Impossible quantity relationships:
   Reserved quantity exceeds physical quantity by 10% to 100%.
   Damaged quantity also exceeds physical quantity by 10% to 80%.

3. High damaged stock:
   Damaged quantity is 60% to 95% of physical quantity.

Derived fields:
- discrepancy = recorded_quantity - physical_quantity
- discrepancy_percentage = discrepancy / physical_quantity * 100
- usable_quantity = max(0, physical_quantity - reserved_quantity - damaged_quantity)
- record_source = SYNTHETIC
- is_anomaly = 1 for injected anomalies and 0 for normal records

Data quality summary:
Missing values: {missing_values}
Duplicate records: {duplicate_records}

Minimum and maximum quantity values:
{quantity_ranges}

Dataset output:
{DATASET_FILE}
"""

REPORT_FILE.write_text(report, encoding="utf-8")

print("\n" + report)
print("Inventory synthetic dataset generated successfully!")