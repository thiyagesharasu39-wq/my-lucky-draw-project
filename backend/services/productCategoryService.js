const { query } = require('../config/db');

/**
 * Generates the next unique category code (e.g. CAT001, CAT006).
 */
async function generateNextCode() {
  const { rows } = await query(`
    SELECT category_code
    FROM "Admin".product_categories
    WHERE category_code ~ '^CAT[0-9]+$'
    ORDER BY CAST(SUBSTRING(category_code FROM 4) AS INTEGER) DESC
    LIMIT 1
  `);

  if (rows.length === 0) {
    return 'CAT001';
  }

  const lastNum = parseInt(rows[0].category_code.slice(3), 10);
  const nextNum = Number.isNaN(lastNum) ? 1 : lastNum + 1;
  return `CAT${String(nextNum).padStart(3, '0')}`;
}

/**
 * Lists all product categories with parent category name and product count.
 */
async function listCategories({ search, status, parentId } = {}) {
  const conditions = [];
  const params = [];

  if (search) {
    params.push(`%${search.trim()}%`);
    conditions.push(
      `(c.category_name ILIKE $${params.length} OR c.category_code ILIKE $${params.length})`
    );
  }

  if (status && ['Active', 'Inactive'].includes(status)) {
    params.push(status === 'Active');
    conditions.push(`c.is_active = $${params.length}`);
  }

  if (parentId !== undefined && parentId !== null && parentId !== '') {
    if (parentId === 'root') {
      conditions.push('c.parent_id IS NULL');
    } else {
      params.push(Number(parentId));
      conditions.push(`c.parent_id = $${params.length}`);
    }
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const { rows } = await query(
    `
    SELECT
      c.id,
      c.category_code,
      c.category_name,
      c.parent_id,
      p.category_name AS parent_name,
      c.description,
      CASE WHEN c.is_active THEN 'Active' ELSE 'Inactive' END AS status,
      c.created_at,
      c.updated_at,
      (SELECT COUNT(*)::int FROM "Admin".products pr WHERE pr.category_id = c.id) AS product_count
    FROM "Admin".product_categories c
    LEFT JOIN "Admin".product_categories p ON c.parent_id = p.id
    ${whereClause}
    ORDER BY c.id ASC
    `,
    params
  );

  return rows;
}

/**
 * Lists only active categories (used for dropdowns).
 */
async function listActiveCategories() {
  const { rows } = await query(`
    SELECT
      c.id,
      c.category_code,
      c.category_name,
      c.parent_id,
      p.category_name AS parent_name
    FROM "Admin".product_categories c
    LEFT JOIN "Admin".product_categories p ON c.parent_id = p.id
    WHERE c.is_active = TRUE
    ORDER BY c.category_name ASC
  `);
  return rows;
}

/**
 * Gets a single category by ID.
 */
async function getCategoryById(id) {
  const { rows } = await query(
    `
    SELECT
      c.id,
      c.category_code,
      c.category_name,
      c.parent_id,
      p.category_name AS parent_name,
      c.description,
      CASE WHEN c.is_active THEN 'Active' ELSE 'Inactive' END AS status,
      c.created_at,
      c.updated_at
    FROM "Admin".product_categories c
    LEFT JOIN "Admin".product_categories p ON c.parent_id = p.id
    WHERE c.id = $1
    `,
    [id]
  );
  return rows[0] || null;
}

/**
 * Creates a new product category.
 */
async function createCategory({ category_code, category_name, parent_id, description, status }) {
  const code = category_code && category_code.trim()
    ? category_code.trim().toUpperCase()
    : await generateNextCode();

  const { rows } = await query(
    `
    INSERT INTO "Admin".product_categories (
      category_code, category_name, parent_id, description, is_active
    )
    VALUES ($1, $2, $3, $4, $5)
    RETURNING id
    `,
    [
      code,
      category_name.trim(),
      parent_id ? Number(parent_id) : null,
      description ? description.trim() : '',
      status !== 'Inactive',
    ]
  );

  return getCategoryById(rows[0].id);
}

/**
 * Updates an existing product category.
 */
async function updateCategory(id, { category_code, category_name, parent_id, description, status }) {
  const numId = Number(id);
  const numParentId = parent_id ? Number(parent_id) : null;

  if (numParentId !== null && numParentId === numId) {
    const err = new Error('A category cannot be its own parent.');
    err.statusCode = 400;
    throw err;
  }

  const { rows } = await query(
    `
    UPDATE "Admin".product_categories
    SET
      category_code = COALESCE($1, category_code),
      category_name = $2,
      parent_id = $3,
      description = $4,
      is_active = $5,
      updated_at = NOW()
    WHERE id = $6
    RETURNING id
    `,
    [
      category_code ? category_code.trim().toUpperCase() : null,
      category_name.trim(),
      numParentId,
      description !== undefined ? String(description).trim() : '',
      status !== 'Inactive',
      numId,
    ]
  );

  if (rows.length === 0) {
    return null;
  }

  return getCategoryById(numId);
}

/**
 * Deletes a category by ID. Prevents deletion if products reference it.
 */
async function deleteCategory(id) {
  const { rows: prodCheck } = await query(
    'SELECT COUNT(*)::int AS count FROM "Admin".products WHERE category_id = $1',
    [id]
  );

  if (prodCheck[0].count > 0) {
    const err = new Error(
      `Cannot delete category because ${prodCheck[0].count} product(s) are assigned to it.`
    );
    err.statusCode = 409;
    throw err;
  }

  const { rows } = await query(
    'DELETE FROM "Admin".product_categories WHERE id = $1 RETURNING id',
    [id]
  );

  return rows.length > 0;
}

module.exports = {
  generateNextCode,
  listCategories,
  listActiveCategories,
  getCategoryById,
  createCategory,
  updateCategory,
  deleteCategory,
};
