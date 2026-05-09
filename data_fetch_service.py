#!/usr/bin/env python3
"""
Service to fetch Zomato restaurant data from Hugging Face
"""

import pandas as pd
from datasets import load_dataset
import json
import os
from datetime import datetime

def fetch_zomato_data():
    """
    Fetch Zomato restaurant data from Hugging Face dataset
    """
    try:
        print("Loading Zomato restaurant dataset from Hugging Face...")
        
        # Load the dataset
        dataset = load_dataset("ManikaSaini/zomato-restaurant-recommendation")
        
        # Get the training data
        train_data = dataset['train']
        
        # Convert to pandas DataFrame
        df = pd.DataFrame(train_data)
        
        print(f"Dataset loaded successfully!")
        print(f"Total records: {len(df)}")
        print(f"Columns: {list(df.columns)}")
        
        # Display sample data
        print("\nSample data:")
        print(df.head())
        
        # Display basic statistics
        print("\nDataset info:")
        print(df.info())
        
        # Display column statistics
        print("\nColumn statistics:")
        print(df.describe())
        
        # Save to CSV for further processing
        output_dir = "data"
        os.makedirs(output_dir, exist_ok=True)
        
        csv_file = os.path.join(output_dir, "zomato_restaurants.csv")
        df.to_csv(csv_file, index=False)
        print(f"\nData saved to: {csv_file}")
        
        # Save sample JSON for quick inspection
        sample_file = os.path.join(output_dir, "zomato_sample.json")
        sample_data = df.head(100).to_dict('records')
        with open(sample_file, 'w') as f:
            json.dump(sample_data, f, indent=2, default=str)
        print(f"Sample data saved to: {sample_file}")
        
        # Analyze unique values in key columns
        print("\nUnique values analysis:")
        for col in ['location', 'cuisines', 'cost', 'rating']:
            if col in df.columns:
                unique_count = df[col].nunique()
                print(f"{col}: {unique_count} unique values")
                if unique_count < 20:
                    print(f"  Values: {df[col].unique()[:10]}")
        
        return df
        
    except Exception as e:
        print(f"Error fetching data: {e}")
        return None

if __name__ == "__main__":
    fetch_zomato_data()
