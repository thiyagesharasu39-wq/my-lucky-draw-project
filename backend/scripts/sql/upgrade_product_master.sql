-- Vetrivel Tiles: Final Product Master Integration Schema
-- Alters existing "Admin".products safely (nullable/defaulted columns) and
-- adds relationship tables reusing existing master tables.

ALTER TABLE "Admin".products
  ADD COLUMN IF NOT EXISTS brand_id INTEGER REFERENCES "Admin".brands(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS uom_id INTEGER REFERENCES "Admin".units_of_measurement(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS purchase_price DECIMAL(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS selling_price DECIMAL(12,2) NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS "Admin".product_attribute_values (
  id SERIAL PRIMARY KEY,
  product_id INTEGER NOT NULL REFERENCES "Admin".products(id) ON DELETE CASCADE,
  attribute_id INTEGER NOT NULL REFERENCES "Admin".attributes(id) ON DELETE CASCADE,
  attribute_value_id INTEGER NOT NULL REFERENCES "Admin".attribute_values(id) ON DELETE CASCADE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_product_attribute UNIQUE (product_id, attribute_id)
);

CREATE TABLE IF NOT EXISTS "Admin".product_sizes (
  id SERIAL PRIMARY KEY,
  product_id INTEGER NOT NULL REFERENCES "Admin".products(id) ON DELETE CASCADE,
  size_id INTEGER NOT NULL REFERENCES "Admin".tile_sizes(id) ON DELETE CASCADE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_product_size UNIQUE (product_id, size_id)
);

CREATE TABLE IF NOT EXISTS "Admin".product_textures (
  id SERIAL PRIMARY KEY,
  product_id INTEGER NOT NULL REFERENCES "Admin".products(id) ON DELETE CASCADE,
  texture_id INTEGER NOT NULL REFERENCES "Admin".texture_assets(id) ON DELETE CASCADE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_product_texture UNIQUE (product_id, texture_id)
);

CREATE INDEX IF NOT EXISTS idx_prod_attr_product ON "Admin".product_attribute_values (product_id);
CREATE INDEX IF NOT EXISTS idx_prod_sizes_product ON "Admin".product_sizes (product_id);
CREATE INDEX IF NOT EXISTS idx_prod_textures_product ON "Admin".product_textures (product_id);
