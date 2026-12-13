import pandas as pd

file_path = "datasets/raw/DataCoSupplyChainDataset1.csv"

df = pd.read_csv(
    file_path,
    encoding="ISO-8859-1",
    low_memory=False
)

print("========== ORIGINAL RECORD VALIDATION ==========")

print("Total records:", len(df))

print(
    "Duplicate Order_Item_Id:",
    df["Order_Item_Id"].duplicated().sum()
)

print(
    "Duplicate Order_Id + Order_Item_Id:",
    df.duplicated(
        subset=["Order_Id", "Order_Item_Id"]
    ).sum()
)

print(
    "Unique Order IDs:",
    df["Order_Id"].nunique()
)

print(
    "Unique Order Item IDs:",
    df["Order_Item_Id"].nunique()
)

print("\n========== PRODUCT DEMAND VALIDATION ==========")

demand = pd.read_csv(
    "datasets/processed/daily_product_demand.csv"
)

print("Demand records:", len(demand))
print("Unique products:", demand["product_id"].nunique())

print("\nTotal historical quantity:", demand["daily_demand"].sum())

print("\nFirst 10 demand records:")
print(demand.head(10))

print("\nValidation completed!")
