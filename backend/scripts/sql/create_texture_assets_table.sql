-- Vetrivel Tiles: Texture Assets Management Schema
-- Uses existing "Admin" schema (case-sensitive).
-- Designed for future Three.js PBR texture mapping (Albedo, Normal, Roughness, Bump, etc.).

CREATE TABLE IF NOT EXISTS "Admin".texture_assets (
  id SERIAL PRIMARY KEY,
  texture_code VARCHAR(50) UNIQUE NOT NULL,
  texture_name VARCHAR(150) NOT NULL,
  texture_path TEXT NOT NULL,
  texture_type VARCHAR(50) DEFAULT 'Albedo',
  description TEXT DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_texture_assets_type ON "Admin".texture_assets (texture_type);
CREATE INDEX IF NOT EXISTS idx_texture_assets_active ON "Admin".texture_assets (is_active);
