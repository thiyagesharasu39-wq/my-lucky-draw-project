require('dotenv').config();

const fs = require('node:fs');
const path = require('node:path');
const { pool, verifyDatabaseConnection } = require('../config/db');

async function initProductImagesTable() {
  try {
    await verifyDatabaseConnection();
    const sqlPath = path.join(
      __dirname,
      'sql',
      'create_product_images_table.sql'
    );
    const sql = fs.readFileSync(sqlPath, 'utf8');
    await pool.query(sql);

    const check = await pool.query(`
      SELECT column_name, data_type
      FROM information_schema.columns
      WHERE table_schema = 'Admin' AND table_name = 'product_images'
      ORDER BY ordinal_position
    `);
    console.log('Admin.product_images ready:', check.rows);
  } catch (err) {
    console.error('Failed to initialize Admin.product_images:', err.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

initProductImagesTable();
