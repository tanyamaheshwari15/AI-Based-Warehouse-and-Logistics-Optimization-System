import pandas as pd
from pathlib import Path

file_path = Path("datasets/raw/DataCoSupplyChainDataset1.csv")

df = pd.read_csv(file_path, encoding="ISO-8859-1", low_memory=False)

print("\n========== DATASET OVERVIEW ==========")
print("Shape:", df.shape)
print("Rows:", len(df))
print("Columns:", len(df.columns))

print("\n========== COLUMN NAMES ==========")
for col in df.columns:
    print(col)

print("\n========== FIRST 5 RECORDS ==========")
print(df.head())

print("\n========== DATA TYPES ==========")
print(df.dtypes)

print("\n========== MISSING VALUES ==========")
print(df.isnull().sum().sort_values(ascending=False))

print("\n========== DUPLICATE RECORDS ==========")
print("Duplicates:", df.duplicated().sum())

print("\n========== NUMERICAL SUMMARY ==========")
print(df.describe())

print("\n========== DATASET CHECK COMPLETE ==========")
