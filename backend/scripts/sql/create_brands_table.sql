-- Vetrivel Tiles: Brand Management Schema
-- Uses existing "Admin" schema (case-sensitive).

CREATE TABLE IF NOT EXISTS "Admin".brands (
  id SERIAL PRIMARY KEY,
  brand_code VARCHAR(50) UNIQUE NOT NULL,
  brand_name VARCHAR(150) NOT NULL,
  description TEXT DEFAULT '',
  brand_logo_path TEXT DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_brands_active ON "Admin".brands (is_active);
