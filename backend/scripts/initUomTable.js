require('dotenv').config();

const fs = require('node:fs');
const path = require('node:path');
const { pool, verifyDatabaseConnection } = require('../config/db');

async function initUomTable() {
  try {
    await verifyDatabaseConnection();
    const sqlPath = path.join(__dirname, 'sql', 'create_uom_table.sql');
    const sql = fs.readFileSync(sqlPath, 'utf8');
    await pool.query(sql);

    const check = await pool.query(`
      SELECT column_name, data_type
      FROM information_schema.columns
      WHERE table_schema = 'Admin' AND table_name = 'units_of_measurement'
      ORDER BY ordinal_position
    `);
    console.log('Admin.units_of_measurement ready:', check.rows);
  } catch (err) {
    console.error('Failed to initialize Admin.units_of_measurement:', err.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

initUomTable();
