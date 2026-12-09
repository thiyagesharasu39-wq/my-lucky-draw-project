-- Vetrivel Tiles: Tile Attributes & Attribute Values Schema
-- Uses existing "Admin" schema (case-sensitive).

CREATE TABLE IF NOT EXISTS "Admin".attributes (
  id SERIAL PRIMARY KEY,
  attribute_code VARCHAR(50) UNIQUE NOT NULL,
  attribute_name VARCHAR(100) NOT NULL,
  attribute_type VARCHAR(50) NOT NULL,
  description TEXT DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS "Admin".attribute_values (
  id SERIAL PRIMARY KEY,
  attribute_id INTEGER NOT NULL REFERENCES "Admin".attributes(id) ON DELETE CASCADE,
  value_label VARCHAR(100) NOT NULL,
  value_code VARCHAR(50) NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_attribute_value_label UNIQUE (attribute_id, value_label),
  CONSTRAINT uq_attribute_value_code UNIQUE (attribute_id, value_code)
);

CREATE INDEX IF NOT EXISTS idx_attributes_type ON "Admin".attributes (attribute_type);
CREATE INDEX IF NOT EXISTS idx_attributes_active ON "Admin".attributes (is_active);
CREATE INDEX IF NOT EXISTS idx_attribute_values_attr_id ON "Admin".attribute_values (attribute_id);

-- Idempotent seed of initial tile specification attribute categories
INSERT INTO "Admin".attributes (attribute_code, attribute_name, attribute_type, description, is_active)
VALUES
  ('ATTR-001', 'Material', 'Material', 'Base body composition of the tile', TRUE),
  ('ATTR-002', 'Colour', 'Colour', 'Primary surface shade or tone', TRUE),
  ('ATTR-003', 'Finish', 'Finish', 'Surface sheen and glaze treatment', TRUE),
  ('ATTR-004', 'Thickness', 'Thickness', 'Nominal tile thickness in millimetres', TRUE),
  ('ATTR-005', 'Surface Type', 'Surface Type', 'Mechanical texture and grip profile', TRUE),
  ('ATTR-006', 'Usage', 'Usage', 'Recommended installation application area', TRUE)
ON CONFLICT (attribute_code) DO NOTHING;

-- Idempotent seed of initial dynamic attribute values
INSERT INTO "Admin".attribute_values (attribute_id, value_label, value_code, sort_order, is_active)
SELECT a.id, v.value_label, v.value_code, v.sort_order, TRUE
FROM "Admin".attributes a
JOIN (
  VALUES
    ('ATTR-001', 'Ceramic', 'CERAMIC', 1),
    ('ATTR-001', 'Porcelain', 'PORCELAIN', 2),
    ('ATTR-001', 'Vitrified', 'VITRIFIED', 3),
    ('ATTR-002', 'White', 'WHITE', 1),
    ('ATTR-002', 'Black', 'BLACK', 2),
    ('ATTR-002', 'Grey', 'GREY', 3),
    ('ATTR-002', 'Beige', 'BEIGE', 4),
    ('ATTR-003', 'Glossy', 'GLOSSY', 1),
    ('ATTR-003', 'Matt', 'MATT', 2),
    ('ATTR-003', 'Satin', 'SATIN', 3),
    ('ATTR-003', 'Rustic', 'RUSTIC', 4),
    ('ATTR-004', '8mm', '8MM', 1),
    ('ATTR-004', '10mm', '10MM', 2),
    ('ATTR-004', '12mm', '12MM', 3),
    ('ATTR-005', 'Polished', 'POLISHED', 1),
    ('ATTR-005', 'Unpolished', 'UNPOLISHED', 2),
    ('ATTR-005', 'Textured', 'TEXTURED', 3),
    ('ATTR-006', 'Floor', 'FLOOR', 1),
    ('ATTR-006', 'Wall', 'WALL', 2),
    ('ATTR-006', 'Outdoor', 'OUTDOOR', 3)
) AS v(attribute_code, value_label, value_code, sort_order)
  ON a.attribute_code = v.attribute_code
ON CONFLICT (attribute_id, value_code) DO NOTHING;
