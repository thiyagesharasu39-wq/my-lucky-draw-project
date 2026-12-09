-- Vetrivel Tiles: Tile Sizes Management Schema
-- Uses existing "Admin" schema (case-sensitive).

CREATE TABLE IF NOT EXISTS "Admin".tile_sizes (
  id SERIAL PRIMARY KEY,
  size_code VARCHAR(50) UNIQUE NOT NULL,
  size_name VARCHAR(100) NOT NULL,
  length DECIMAL(10,2) NOT NULL CHECK (length > 0),
  width DECIMAL(10,2) NOT NULL CHECK (width > 0),
  measurement_unit VARCHAR(10) NOT NULL DEFAULT 'MM' CHECK (measurement_unit IN ('MM', 'CM')),
  description TEXT DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_tile_sizes_active ON "Admin".tile_sizes (is_active);
CREATE INDEX IF NOT EXISTS idx_tile_sizes_unit ON "Admin".tile_sizes (measurement_unit);
