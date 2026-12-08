const { query } = require('../config/db');

/**
 * Generates the next unique product code (e.g. VT-1001, VT-1006).
 */
async function generateNextCode() {
  const { rows } = await query(`
    SELECT product_code
    FROM "Admin".products
    WHERE product_code ~ '^VT-[0-9]+$'
    ORDER BY CAST(SUBSTRING(product_code FROM 4) AS INTEGER) DESC
    LIMIT 1
  `);

  if (rows.length === 0) {
    return 'VT-1001';
  }

  const lastNum = parseInt(rows[0].product_code.slice(3), 10);
  const nextNum = Number.isNaN(lastNum) ? 1001 : lastNum + 1;
  return `VT-${nextNum}`;
}

/**
 * Lists products with category name and optional filters.
 */
async function listProducts({ search, categoryId, brand, status } = {}) {
  const conditions = [];
  const params = [];

  if (search) {
    params.push(`%${search.trim()}%`);
    conditions.push(
      `(p.product_name ILIKE $${params.length} OR p.product_code ILIKE $${params.length})`
    );
  }

  if (categoryId) {
    params.push(Number(categoryId));
    conditions.push(`p.category_id = $${params.length}`);
  }

  if (brand) {
    params.push(brand.trim());
    conditions.push(`p.brand ILIKE $${params.length}`);
  }

  if (status && ['Active', 'Inactive'].includes(status)) {
    params.push(status);
    conditions.push(`p.status = $${params.length}`);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const { rows } = await query(
    `
    SELECT
      p.id,
      p.product_code,
      p.product_name,
      p.category_id,
      c.category_name,
      p.brand,
      p.description,
      p.image_url,
      p.status,
      p.created_at,
      p.updated_at
    FROM "Admin".products p
    LEFT JOIN "Admin".product_categories c ON p.category_id = c.id
    ${whereClause}
    ORDER BY p.id ASC
    `,
    params
  );

  return rows;
}

/**
 * Gets a single product by ID.
 */
async function getProductById(id) {
  const { rows } = await query(
    `
    SELECT
      p.id,
      p.product_code,
      p.product_name,
      p.category_id,
      c.category_name,
      p.brand,
      p.description,
      p.image_url,
      p.status,
      p.created_at,
      p.updated_at
    FROM "Admin".products p
    LEFT JOIN "Admin".product_categories c ON p.category_id = c.id
    WHERE p.id = $1
    `,
    [id]
  );

  return rows[0] || null;
}

/**
 * Creates a new product.
 */
async function createProduct({
  product_code,
  product_name,
  category_id,
  brand,
  description,
  image_url,
  status,
}) {
  const code =
    product_code && product_code.trim()
      ? product_code.trim().toUpperCase()
      : await generateNextCode();

  const { rows } = await query(
    `
    INSERT INTO "Admin".products (
      product_code, product_name, category_id, brand, description, image_url, status
    )
    VALUES ($1, $2, $3, $4, $5, $6, $7)
    RETURNING id
    `,
    [
      code,
      product_name.trim(),
      Number(category_id),
      brand ? brand.trim() : 'Vetrivel',
      description ? description.trim() : '',
      image_url ? image_url.trim() : '',
      status || 'Active',
    ]
  );

  return getProductById(rows[0].id);
}

/**
 * Updates an existing product.
 */
async function updateProduct(
  id,
  { product_code, product_name, category_id, brand, description, image_url, status }
) {
  const numId = Number(id);
  const { rows } = await query(
    `
    UPDATE "Admin".products
    SET
      product_code = COALESCE($1, product_code),
      product_name = $2,
      category_id = $3,
      brand = $4,
      description = $5,
      image_url = COALESCE($6, image_url),
      status = $7,
      updated_at = NOW()
    WHERE id = $8
    RETURNING id
    `,
    [
      product_code ? product_code.trim().toUpperCase() : null,
      product_name.trim(),
      Number(category_id),
      brand ? brand.trim() : 'Vetrivel',
      description !== undefined ? String(description).trim() : '',
      image_url !== undefined ? String(image_url).trim() : null,
      status || 'Active',
      numId,
    ]
  );

  if (rows.length === 0) {
    return null;
  }

  return getProductById(numId);
}

/**
 * Deletes a product by ID.
 */
async function deleteProduct(id) {
  const { rows } = await query(
    'DELETE FROM "Admin".products WHERE id = $1 RETURNING id',
    [id]
  );
  return rows.length > 0;
}

module.exports = {
  generateNextCode,
  listProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
};
