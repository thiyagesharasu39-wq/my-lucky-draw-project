-- Vetrivel Tiles: Unit of Measurement (UOM) Management Schema
-- Uses existing "Admin" schema (case-sensitive).

CREATE TABLE IF NOT EXISTS "Admin".units_of_measurement (
  id SERIAL PRIMARY KEY,
  unit_code VARCHAR(30) UNIQUE NOT NULL,
  unit_name VARCHAR(100) NOT NULL,
  unit_symbol VARCHAR(20) NOT NULL,
  description TEXT DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_uoms_active ON "Admin".units_of_measurement (is_active);
