require('dotenv').config();

const fs = require('node:fs');
const path = require('node:path');
const { pool, verifyDatabaseConnection } = require('../config/db');

async function initAttributeTables() {
  try {
    await verifyDatabaseConnection();
    const sqlPath = path.join(__dirname, 'sql', 'create_attributes_tables.sql');
    const sql = fs.readFileSync(sqlPath, 'utf8');
    await pool.query(sql);

    const attrs = await pool.query(
      'SELECT id, attribute_code, attribute_name, attribute_type, is_active FROM "Admin".attributes ORDER BY id ASC'
    );
    const vals = await pool.query(
      'SELECT COUNT(*)::int AS total_values FROM "Admin".attribute_values'
    );
    console.log('Admin.attributes ready:', attrs.rows);
    console.log('Admin.attribute_values count:', vals.rows[0]?.total_values);
  } catch (err) {
    console.error('Failed to initialize attribute tables:', err.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

initAttributeTables();
