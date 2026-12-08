require('dotenv').config();

const { pool, verifyDatabaseConnection } = require('../config/db');

const CREATE_PRODUCT_TABLES_SQL = `
  CREATE TABLE IF NOT EXISTS "Admin".product_categories (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    category_code VARCHAR(30) UNIQUE NOT NULL,
    category_name VARCHAR(120) NOT NULL,
    parent_id BIGINT REFERENCES "Admin".product_categories(id) ON DELETE SET NULL,
    description VARCHAR(500) DEFAULT '',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS "Admin".products (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    product_code VARCHAR(40) UNIQUE NOT NULL,
    product_name VARCHAR(150) NOT NULL,
    category_id BIGINT NOT NULL REFERENCES "Admin".product_categories(id) ON DELETE RESTRICT,
    brand VARCHAR(100) DEFAULT '',
    tiles_type VARCHAR(50) DEFAULT '',
    description VARCHAR(500) DEFAULT '',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
  );

  ALTER TABLE "Admin".products ADD COLUMN IF NOT EXISTS tiles_type VARCHAR(50) DEFAULT '';
`;

async function initProductTables() {
  try {
    await verifyDatabaseConnection();
    await pool.query(CREATE_PRODUCT_TABLES_SQL);

    const tables = await pool.query(`
      SELECT table_name
      FROM information_schema.tables
      WHERE table_schema = 'Admin'
        AND table_name IN ('product_categories', 'products')
      ORDER BY table_name
    `);
    console.log('Product tables ready in "Admin":', tables.rows);
  } catch (err) {
    console.error('Failed to initialize product tables:', err.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

initProductTables();
