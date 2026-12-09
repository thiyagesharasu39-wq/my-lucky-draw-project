require('dotenv').config();

const fs = require('node:fs');
const path = require('node:path');
const { pool, verifyDatabaseConnection } = require('../config/db');

async function initProductMasterTables() {
  try {
    await verifyDatabaseConnection();
    const sqlPath = path.join(__dirname, 'sql', 'upgrade_product_master.sql');
    const sql = fs.readFileSync(sqlPath, 'utf8');
    await pool.query(sql);

    const tables = await pool.query(`
      SELECT table_name
      FROM information_schema.tables
      WHERE table_schema = 'Admin'
        AND table_name IN ('products', 'product_attribute_values', 'product_sizes', 'product_textures')
      ORDER BY table_name
    `);
    console.log('Product Master tables ready:', tables.rows);
  } catch (err) {
    console.error('Failed to upgrade Product Master schema:', err.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

initProductMasterTables();
