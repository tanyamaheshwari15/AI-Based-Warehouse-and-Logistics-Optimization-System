import pandas as pd
from pathlib import Path

# ----------------------------------
# 1. File paths
# ----------------------------------

RAW_FILE = Path("datasets/raw/DataCoSupplyChainDataset1.csv")
PROCESSED_DIR = Path("datasets/processed")
REPORT_DIR = Path("reports")

PROCESSED_DIR.mkdir(parents=True, exist_ok=True)
REPORT_DIR.mkdir(parents=True, exist_ok=True)

# ----------------------------------
# 2. Load original dataset
# ----------------------------------

print("Loading original dataset...")

df = pd.read_csv(
    RAW_FILE,
    encoding="ISO-8859-1",
    low_memory=False
)

original_rows = len(df)

# ----------------------------------
# 3. Select useful columns
# ----------------------------------

required_columns = [
    "Product_Card_Id",
    "Product_Name",
    "Category_Name",
    "Department_Name",
    "order_date_(DateOrders)",
    "Order_Item_Quantity",
    "Product_Price",
    "Sales",
    "Market"
]

missing_columns = [
    col for col in required_columns if col not in df.columns
]

if missing_columns:
    raise ValueError(f"Missing required columns: {missing_columns}")

df = df[required_columns].copy()

# ----------------------------------
# 4. Convert data types
# ----------------------------------

df["order_date_(DateOrders)"] = pd.to_datetime(
    df["order_date_(DateOrders)"],
    errors="coerce"
)

numeric_columns = [
    "Product_Card_Id",
    "Order_Item_Quantity",
    "Product_Price",
    "Sales"
]

for col in numeric_columns:
    df[col] = pd.to_numeric(df[col], errors="coerce")

# ----------------------------------
# 5. Check data quality
# ----------------------------------

invalid_dates = df["order_date_(DateOrders)"].isna().sum()

invalid_quantities = (
    df["Order_Item_Quantity"].isna()
    | (df["Order_Item_Quantity"] <= 0)
).sum()

missing_product_ids = df["Product_Card_Id"].isna().sum()

missing_product_names = df["Product_Name"].isna().sum()

# ----------------------------------
# 6. Remove invalid records
# ----------------------------------

df = df.dropna(
    subset=[
        "Product_Card_Id",
        "Product_Name",
        "order_date_(DateOrders)",
        "Order_Item_Quantity"
    ]
)

df = df[df["Order_Item_Quantity"] > 0].copy()

# ----------------------------------
# 7. Standardize column names
# ----------------------------------

df = df.rename(columns={
    "Product_Card_Id": "product_id",
    "Product_Name": "product_name",
    "Category_Name": "category",
    "Department_Name": "department",
    "order_date_(DateOrders)": "order_date",
    "Order_Item_Quantity": "quantity",
    "Product_Price": "product_price",
    "Sales": "sales",
    "Market": "market"
})

df["order_date"] = df["order_date"].dt.normalize()

# ----------------------------------
# 8. Save cleaned historical orders
# ----------------------------------

cleaned_file = PROCESSED_DIR / "cleaned_historical_orders.csv"

df.to_csv(cleaned_file, index=False)

# ----------------------------------
# 9. Aggregate daily product demand
# ----------------------------------

daily_demand = (
    df.groupby(
        ["product_id", "product_name", "order_date"],
        as_index=False
    )
    .agg(
        daily_demand=("quantity", "sum"),
        daily_sales=("sales", "sum")
    )
    .sort_values(["product_id", "order_date"])
)

daily_file = PROCESSED_DIR / "daily_product_demand.csv"

daily_demand.to_csv(daily_file, index=False)

# ----------------------------------
# 10. Generate preprocessing report
# ----------------------------------

report = f"""
DATASET PREPROCESSING REPORT
============================

Original rows: {original_rows}
Cleaned rows: {len(df)}
Removed rows: {original_rows - len(df)}

Invalid dates found: {invalid_dates}
Invalid quantities found: {invalid_quantities}
Missing product IDs found: {missing_product_ids}
Missing product names found: {missing_product_names}

Cleaned dataset shape: {df.shape}
Daily demand dataset shape: {daily_demand.shape}

Date range:
{df['order_date'].min()} to {df['order_date'].max()}

Unique products: {df['product_id'].nunique()}

Duplicate rows after cleaning: {df.duplicated().sum()}

Output files:
1. datasets/processed/cleaned_historical_orders.csv
2. datasets/processed/daily_product_demand.csv

Original dataset was not modified.
Customer personal information was excluded.
"""

report_file = REPORT_DIR / "preprocessing_report.txt"
report_file.write_text(report, encoding="utf-8")

print(report)
print("Preprocessing completed successfully!")
