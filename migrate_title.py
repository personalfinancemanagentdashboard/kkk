#!/usr/bin/env python3
"""Migrate transactions table to make title nullable."""
import os
from sqlalchemy import create_engine, text

if __name__ == "__main__":
    database_url = os.environ.get("DATABASE_URL")
    if not database_url:
        print("ERROR: DATABASE_URL not set")
        exit(1)
    
    engine = create_engine(database_url)
    
    with engine.connect() as conn:
        try:
            conn.execute(text("ALTER TABLE transactions ALTER COLUMN title DROP NOT NULL"))
            conn.commit()
            print("✓ Database updated: title column is now nullable")
        except Exception as e:
            if "does not exist" in str(e):
                print("✓ Column is already nullable")
            else:
                print(f"Error: {e}")
                raise
