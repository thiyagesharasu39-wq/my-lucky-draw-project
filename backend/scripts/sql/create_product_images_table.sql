-- Vetrivel Tiles: Product Images Management Schema
-- Uses existing "Admin" schema and references existing "Admin".products(id).

CREATE TABLE IF NOT EXISTS "Admin".product_images (
  id SERIAL PRIMARY KEY,
  product_id INTEGER NOT NULL REFERENCES "Admin".products(id) ON DELETE CASCADE,
  image_name VARCHAR(255) DEFAULT '',
  image_path TEXT NOT NULL,
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  display_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_product_images_product_id
  ON "Admin".product_images (product_id);

CREATE INDEX IF NOT EXISTS idx_product_images_order
  ON "Admin".product_images (product_id, display_order);

-- Enforce at most one primary image per product
CREATE UNIQUE INDEX IF NOT EXISTS idx_product_images_one_primary
  ON "Admin".product_images (product_id)
  WHERE is_primary = TRUE;
