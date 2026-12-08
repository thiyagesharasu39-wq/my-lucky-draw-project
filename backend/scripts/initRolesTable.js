require('dotenv').config();

const { pool, verifyDatabaseConnection } = require('../config/db');

const CREATE_ROLES_TABLE_SQL = `
  CREATE TABLE IF NOT EXISTS "Admin".roles (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name VARCHAR(50) UNIQUE NOT NULL,
    display_name VARCHAR(100) NOT NULL,
    description VARCHAR(255) DEFAULT '',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
`;

const SEED_DEFAULT_ROLES_SQL = `
  INSERT INTO "Admin".roles (name, display_name, description, is_active)
  VALUES
    ('admin', 'Administrator', 'Full access to system administration, users, roles, and showroom operations.', TRUE),
    ('manager', 'Showroom Manager', 'Manages showroom inventory, pricing, quotations, and staff workflows.', TRUE),
    ('staff', 'Sales Executive', 'Handles customer inquiries, tile estimates, and billing entries.', TRUE)
  ON CONFLICT (name) DO NOTHING;
`;

async function initRolesTable() {
  try {
    await verifyDatabaseConnection();
    await pool.query(CREATE_ROLES_TABLE_SQL);
    await pool.query(SEED_DEFAULT_ROLES_SQL);
    const result = await pool.query(
      'SELECT id, name, display_name, is_active FROM "Admin".roles ORDER BY id ASC'
    );
    console.log('Admin.roles table ready:', result.rows);
  } catch (err) {
    console.error('Failed to initialize Admin.roles table:', err.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

initRolesTable();
