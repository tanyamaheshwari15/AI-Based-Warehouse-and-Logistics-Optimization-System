import pandas as pd
from pathlib import Path

# -----------------------------------
# 1. Load daily demand dataset
# -----------------------------------

input_file = Path("datasets/processed/daily_product_demand.csv")

output_dir = Path("datasets/processed")
report_dir = Path("reports")

df = pd.read_csv(input_file, parse_dates=["order_date"])

print("Original daily demand records:", len(df))

# -----------------------------------
# 2. Create continuous daily records
#    between first and last sale
#    for each product
# -----------------------------------

product_series = []

for product_id, group in df.groupby("product_id"):

    group = group.sort_values("order_date").copy()

    date_range = pd.date_range(
        start=group["order_date"].min(),
        end=group["order_date"].max(),
        freq="D"
    )

    group = (
        group.set_index("order_date")
        .reindex(date_range)
    )

    group.index.name = "order_date"

    group["product_id"] = product_id
    group["product_name"] = group["product_name"].ffill().bfill()

    # Missing dates between first and last sale = zero demand
    group["daily_demand"] = group["daily_demand"].fillna(0)
    group["daily_sales"] = group["daily_sales"].fillna(0)

    product_series.append(group.reset_index())

continuous_df = pd.concat(
    product_series,
    ignore_index=True
)

continuous_df = continuous_df.sort_values(
    ["product_id", "order_date"]
).reset_index(drop=True)

print("Records after daily calendar preparation:", len(continuous_df))

# -----------------------------------
# 3. Create historical lag features
# -----------------------------------

grouped = continuous_df.groupby("product_id")["daily_demand"]

continuous_df["lag_1"] = grouped.shift(1)
continuous_df["lag_7"] = grouped.shift(7)
continuous_df["lag_14"] = grouped.shift(14)

# -----------------------------------
# 4. Create rolling average features
# -----------------------------------

continuous_df["rolling_mean_7"] = (
    continuous_df.groupby("product_id")["daily_demand"]
    .transform(lambda x: x.shift(1).rolling(7).mean())
)

continuous_df["rolling_mean_14"] = (
    continuous_df.groupby("product_id")["daily_demand"]
    .transform(lambda x: x.shift(1).rolling(14).mean())
)

# -----------------------------------
# 5. Create calendar features
# -----------------------------------

continuous_df["day_of_week"] = (
    continuous_df["order_date"].dt.dayofweek
)

continuous_df["month"] = (
    continuous_df["order_date"].dt.month
)

continuous_df["day_of_year"] = (
    continuous_df["order_date"].dt.dayofyear
)

# -----------------------------------
# 6. Remove rows without enough history
# -----------------------------------

feature_columns = [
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

target_column = "daily_demand"

model_df = continuous_df.dropna(
    subset=[
        "lag_1",
        "lag_7",
        "lag_14",
        "rolling_mean_7",
        "rolling_mean_14"
    ]
).copy()

# -----------------------------------
# 7. Chronological train-test split
# -----------------------------------

unique_dates = sorted(model_df["order_date"].unique())

split_index = int(len(unique_dates) * 0.80)

if split_index >= len(unique_dates):
    raise ValueError("Not enough dates for train-test split.")

split_date = unique_dates[split_index]

train_df = model_df[
    model_df["order_date"] < split_date
].copy()

test_df = model_df[
    model_df["order_date"] >= split_date
].copy()

# -----------------------------------
# 8. Save training and testing data
# -----------------------------------

train_columns = feature_columns + [target_column]

train_df[train_columns].to_csv(
    output_dir / "demand_train.csv",
    index=False
)

test_df[train_columns].to_csv(
    output_dir / "demand_test.csv",
    index=False
)

# -----------------------------------
# 9. Generate report
# -----------------------------------

report = f"""
FEATURE ENGINEERING REPORT
==========================

Original daily demand records: {len(df)}
Continuous daily records: {len(continuous_df)}
Model-ready records: {len(model_df)}

Unique products: {model_df['product_id'].nunique()}

Training records: {len(train_df)}
Testing records: {len(test_df)}

Training date range:
{train_df['order_date'].min()} to {train_df['order_date'].max()}

Testing date range:
{test_df['order_date'].min()} to {test_df['order_date'].max()}

Split date: {split_date}

Features:
{feature_columns}

Target:
{target_column}

Output:
1. datasets/processed/demand_train.csv
2. datasets/processed/demand_test.csv

Method:
Chronological 80:20 split.
Lag and rolling features use only previous demand.
"""

(report_dir / "feature_engineering_report.txt").write_text(
    report,
    encoding="utf-8"
)

print(report)
print("Feature engineering completed successfully!")