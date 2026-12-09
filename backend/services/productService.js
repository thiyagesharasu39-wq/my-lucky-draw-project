const { pool, query } = require('../config/db');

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

function formatProductRow(row) {
  return {
    id: Number(row.id),
    product_code: row.product_code,
    product_name: row.product_name,
    category_id: Number(row.category_id),
    category_name: row.category_name ?? undefined,
    brand_id: row.brand_id !== null && row.brand_id !== undefined ? Number(row.brand_id) : null,
    brand: row.brand ?? '',
    uom_id: row.uom_id !== null && row.uom_id !== undefined ? Number(row.uom_id) : null,
    uom_name: row.uom_name ?? undefined,
    uom_symbol: row.uom_symbol ?? undefined,
    tiles_type: row.tiles_type ?? '',
    description: row.description ?? '',
    purchase_price: Number(row.purchase_price ?? 0),
    selling_price: Number(row.selling_price ?? 0),
    image_url: row.image_url ?? '',
    size_count: row.size_count !== undefined ? Number(row.size_count) : 0,
    status: row.status,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

/**
 * Lists products with category, brand, UOM, primary image, and optional filters.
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
    conditions.push(`COALESCE(b.brand_name, p.brand) ILIKE $${params.length}`);
  }

  if (status && ['Active', 'Inactive'].includes(status)) {
    params.push(status === 'Active');
    conditions.push(`p.is_active = $${params.length}`);
  }

  const whereClause =
    conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const { rows } = await query(
    `
    SELECT
      p.id,
      p.product_code,
      p.product_name,
      p.category_id,
      c.category_name,
      p.brand_id,
      COALESCE(b.brand_name, p.brand) AS brand,
      p.uom_id,
      u.unit_name AS uom_name,
      u.unit_symbol AS uom_symbol,
      p.tiles_type,
      p.description,
      p.purchase_price,
      p.selling_price,
      COALESCE(
        (
          SELECT pi.image_path
          FROM "Admin".product_images pi
          WHERE pi.product_id = p.id
          ORDER BY pi.is_primary DESC, pi.display_order ASC, pi.id ASC
          LIMIT 1
        ),
        ''
      ) AS image_url,
      (
        SELECT COUNT(*)::int
        FROM "Admin".product_sizes ps
        WHERE ps.product_id = p.id
      ) AS size_count,
      CASE WHEN p.is_active THEN 'Active' ELSE 'Inactive' END AS status,
      p.created_at,
      p.updated_at
    FROM "Admin".products p
    LEFT JOIN "Admin".product_categories c ON p.category_id = c.id
    LEFT JOIN "Admin".brands b ON p.brand_id = b.id
    LEFT JOIN "Admin".units_of_measurement u ON p.uom_id = u.id
    ${whereClause}
    ORDER BY p.id ASC
    `,
    params
  );

  return rows.map(formatProductRow);
}

/**
 * Gets a single product by ID including specifications, sizes, textures, and images.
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
      p.brand_id,
      COALESCE(b.brand_name, p.brand) AS brand,
      p.uom_id,
      u.unit_name AS uom_name,
      u.unit_symbol AS uom_symbol,
      p.tiles_type,
      p.description,
      p.purchase_price,
      p.selling_price,
      COALESCE(
        (
          SELECT pi.image_path
          FROM "Admin".product_images pi
          WHERE pi.product_id = p.id
          ORDER BY pi.is_primary DESC, pi.display_order ASC, pi.id ASC
          LIMIT 1
        ),
        ''
      ) AS image_url,
      CASE WHEN p.is_active THEN 'Active' ELSE 'Inactive' END AS status,
      p.created_at,
      p.updated_at
    FROM "Admin".products p
    LEFT JOIN "Admin".product_categories c ON p.category_id = c.id
    LEFT JOIN "Admin".brands b ON p.brand_id = b.id
    LEFT JOIN "Admin".units_of_measurement u ON p.uom_id = u.id
    WHERE p.id = $1
    `,
    [id]
  );

  if (rows.length === 0) {
    return null;
  }

  const [attrRes, sizesRes, texturesRes, imagesRes] = await Promise.all([
    query(
      `SELECT attribute_id, attribute_value_id
       FROM "Admin".product_attribute_values
       WHERE product_id = $1
       ORDER BY id ASC`,
      [id]
    ),
    query(
      `SELECT size_id
       FROM "Admin".product_sizes
       WHERE product_id = $1
       ORDER BY id ASC`,
      [id]
    ),
    query(
      `SELECT texture_id
       FROM "Admin".product_textures
       WHERE product_id = $1
       ORDER BY id ASC`,
      [id]
    ),
    query(
      `SELECT id, product_id, image_name, image_path, is_primary, display_order, is_active, created_at, updated_at
       FROM "Admin".product_images
       WHERE product_id = $1
       ORDER BY is_primary DESC, display_order ASC, id ASC`,
      [id]
    ),
  ]);

  const formatted = formatProductRow(rows[0]);
  return {
    ...formatted,
    size_count: sizesRes.rows.length,
    attribute_values: attrRes.rows.map((r) => ({
      attribute_id: Number(r.attribute_id),
      attribute_value_id: Number(r.attribute_value_id),
    })),
    size_ids: sizesRes.rows.map((r) => Number(r.size_id)),
    texture_ids: texturesRes.rows.map((r) => Number(r.texture_id)),
    images: imagesRes.rows.map((r) => ({
      id: Number(r.id),
      product_id: Number(r.product_id),
      image_name: r.image_name ?? '',
      image_path: r.image_path,
      is_primary: Boolean(r.is_primary),
      display_order: Number(r.display_order ?? 0),
      is_active: Boolean(r.is_active),
    })),
  };
}

async function resolveBrandName(client, brandId, fallbackBrand) {
  if (brandId) {
    const res = await client.query(
      'SELECT brand_name FROM "Admin".brands WHERE id = $1 LIMIT 1',
      [Number(brandId)]
    );
    if (res.rows.length > 0) {
      return res.rows[0].brand_name;
    }
  }
  return fallbackBrand && String(fallbackBrand).trim()
    ? String(fallbackBrand).trim()
    : 'Vetrivel';
}

async function syncProductMappings(
  client,
  productId,
  { attribute_values, size_ids, texture_ids }
) {
  if (Array.isArray(attribute_values)) {
    await client.query(
      'DELETE FROM "Admin".product_attribute_values WHERE product_id = $1',
      [productId]
    );
    for (const pair of attribute_values) {
      const attrId = Number(pair?.attribute_id);
      const valId = Number(pair?.attribute_value_id);
      if (Number.isInteger(attrId) && attrId > 0 && Number.isInteger(valId) && valId > 0) {
        await client.query(
          `INSERT INTO "Admin".product_attribute_values (product_id, attribute_id, attribute_value_id)
           VALUES ($1, $2, $3)
           ON CONFLICT (product_id, attribute_id)
           DO UPDATE SET attribute_value_id = EXCLUDED.attribute_value_id`,
          [productId, attrId, valId]
        );
      }
    }
  }

  if (Array.isArray(size_ids)) {
    await client.query(
      'DELETE FROM "Admin".product_sizes WHERE product_id = $1',
      [productId]
    );
    const uniqueSizeIds = [...new Set(size_ids.map(Number).filter((n) => Number.isInteger(n) && n > 0))];
    for (const sizeId of uniqueSizeIds) {
      await client.query(
        `INSERT INTO "Admin".product_sizes (product_id, size_id)
         VALUES ($1, $2)
         ON CONFLICT (product_id, size_id) DO NOTHING`,
        [productId, sizeId]
      );
    }
  }

  if (Array.isArray(texture_ids)) {
    await client.query(
      'DELETE FROM "Admin".product_textures WHERE product_id = $1',
      [productId]
    );
    const uniqueTextureIds = [...new Set(texture_ids.map(Number).filter((n) => Number.isInteger(n) && n > 0))];
    for (const textureId of uniqueTextureIds) {
      await client.query(
        `INSERT INTO "Admin".product_textures (product_id, texture_id)
         VALUES ($1, $2)
         ON CONFLICT (product_id, texture_id) DO NOTHING`,
        [productId, textureId]
      );
    }
  }
}

/**
 * Creates a new product with all master mappings inside a transaction.
 */
async function createProduct({
  product_code,
  product_name,
  category_id,
  brand_id = null,
  brand,
  uom_id = null,
  tiles_type,
  description,
  purchase_price = 0,
  selling_price = 0,
  status,
  attribute_values,
  size_ids,
  texture_ids,
}) {
  const code =
    product_code && product_code.trim()
      ? product_code.trim().toUpperCase()
      : await generateNextCode();

  const client = await pool.connect();
  let createdId;

  try {
    await client.query('BEGIN');
    const resolvedBrand = await resolveBrandName(client, brand_id, brand);

    const { rows } = await client.query(
      `
      INSERT INTO "Admin".products (
        product_code, product_name, category_id, brand_id, brand, uom_id,
        tiles_type, description, purchase_price, selling_price, is_active
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
      RETURNING id
      `,
      [
        code,
        product_name.trim(),
        Number(category_id),
        brand_id ? Number(brand_id) : null,
        resolvedBrand,
        uom_id ? Number(uom_id) : null,
        tiles_type ? tiles_type.trim() : '',
        description ? description.trim() : '',
        Number(purchase_price) || 0,
        Number(selling_price) || 0,
        status !== 'Inactive',
      ]
    );

    createdId = Number(rows[0].id);
    await syncProductMappings(client, createdId, {
      attribute_values,
      size_ids,
      texture_ids,
    });
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }

  return getProductById(createdId);
}

/**
 * Updates an existing product and its master mappings inside a transaction.
 */
async function updateProduct(
  id,
  {
    product_code,
    product_name,
    category_id,
    brand_id = null,
    brand,
    uom_id = null,
    tiles_type,
    description,
    purchase_price = 0,
    selling_price = 0,
    status,
    attribute_values,
    size_ids,
    texture_ids,
  }
) {
  const numId = Number(id);
  const client = await pool.connect();

  try {
    await client.query('BEGIN');
    const resolvedBrand = await resolveBrandName(client, brand_id, brand);

    const { rows } = await client.query(
      `
      UPDATE "Admin".products
      SET
        product_code = COALESCE($1, product_code),
        product_name = $2,
        category_id = $3,
        brand_id = $4,
        brand = $5,
        uom_id = $6,
        tiles_type = $7,
        description = $8,
        purchase_price = $9,
        selling_price = $10,
        is_active = $11,
        updated_at = NOW()
      WHERE id = $12
      RETURNING id
      `,
      [
        product_code ? product_code.trim().toUpperCase() : null,
        product_name.trim(),
        Number(category_id),
        brand_id ? Number(brand_id) : null,
        resolvedBrand,
        uom_id ? Number(uom_id) : null,
        tiles_type !== undefined ? String(tiles_type).trim() : '',
        description !== undefined ? String(description).trim() : '',
        Number(purchase_price) || 0,
        Number(selling_price) || 0,
        status !== 'Inactive',
        numId,
      ]
    );

    if (rows.length === 0) {
      await client.query('ROLLBACK');
      return null;
    }

    await syncProductMappings(client, numId, {
      attribute_values,
      size_ids,
      texture_ids,
    });
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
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
