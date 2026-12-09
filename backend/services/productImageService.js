const fs = require('node:fs');
const path = require('node:path');
const { pool, query } = require('../config/db');
const { AuthError } = require('./authService');

const UPLOADS_BASE_DIR = path.resolve(__dirname, '..', 'uploads');

function formatImageRow(row) {
  return {
    id: Number(row.id),
    product_id: Number(row.product_id),
    product_name: row.product_name ?? undefined,
    product_code: row.product_code ?? undefined,
    image_name: row.image_name ?? '',
    image_path: row.image_path,
    is_primary: Boolean(row.is_primary),
    display_order: Number(row.display_order ?? 0),
    is_active: Boolean(row.is_active),
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

function removeDiskFileSafe(relativeImagePath) {
  if (!relativeImagePath || typeof relativeImagePath !== 'string') {
    return;
  }
  const normalized = relativeImagePath.replace(/^\/+uploads\/+/, '');
  const resolved = path.resolve(UPLOADS_BASE_DIR, normalized);
  if (!resolved.startsWith(UPLOADS_BASE_DIR)) {
    return;
  }
  if (fs.existsSync(resolved)) {
    try {
      fs.unlinkSync(resolved);
    } catch {
      // Best-effort cleanup
    }
  }
}

async function listProductImages({ productId, search, status } = {}) {
  const conditions = [];
  const params = [];

  if (productId !== undefined && productId !== null && String(productId).trim() !== '') {
    const parsedProductId = Number(productId);
    if (!Number.isInteger(parsedProductId) || parsedProductId <= 0) {
      throw new AuthError('Invalid product filter.', 400);
    }
    params.push(parsedProductId);
    conditions.push(`pi.product_id = $${params.length}`);
  }

  if (typeof search === 'string' && search.trim()) {
    params.push(`%${search.trim()}%`);
    conditions.push(
      `(pi.image_name ILIKE $${params.length} OR p.product_name ILIKE $${params.length} OR p.product_code ILIKE $${params.length})`
    );
  }

  if (status === 'active' || status === 'true') {
    conditions.push('pi.is_active = TRUE');
  } else if (status === 'inactive' || status === 'false') {
    conditions.push('pi.is_active = FALSE');
  }

  const whereClause =
    conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const sql = `
    SELECT
      pi.id,
      pi.product_id,
      p.product_name,
      p.product_code,
      pi.image_name,
      pi.image_path,
      pi.is_primary,
      pi.display_order,
      pi.is_active,
      pi.created_at,
      pi.updated_at
    FROM "Admin".product_images pi
    INNER JOIN "Admin".products p ON p.id = pi.product_id
    ${whereClause}
    ORDER BY pi.product_id ASC, pi.is_primary DESC, pi.display_order ASC, pi.id ASC
  `;

  const result = await query(sql, params);
  return result.rows.map(formatImageRow);
}

async function getProductImageById(id) {
  const result = await query(
    `SELECT
       pi.id,
       pi.product_id,
       p.product_name,
       p.product_code,
       pi.image_name,
       pi.image_path,
       pi.is_primary,
       pi.display_order,
       pi.is_active,
       pi.created_at,
       pi.updated_at
     FROM "Admin".product_images pi
     INNER JOIN "Admin".products p ON p.id = pi.product_id
     WHERE pi.id = $1
     LIMIT 1`,
    [id]
  );
  return result.rows[0] ? formatImageRow(result.rows[0]) : null;
}

async function uploadImages(productId, files) {
  const parsedProductId = Number(productId);
  if (!Number.isInteger(parsedProductId) || parsedProductId <= 0) {
    throw new AuthError('Valid product_id is required.', 400);
  }

  if (!Array.isArray(files) || files.length === 0) {
    throw new AuthError('Please select at least one image to upload.', 400);
  }

  const productCheck = await query(
    'SELECT id, product_name, product_code FROM "Admin".products WHERE id = $1 LIMIT 1',
    [parsedProductId]
  );
  if (productCheck.rows.length === 0) {
    for (const file of files) {
      removeDiskFileSafe(`/uploads/products/${file.filename}`);
    }
    throw new AuthError('Selected product does not exist.', 404);
  }

  const product = productCheck.rows[0];
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const primaryCheck = await client.query(
      'SELECT id FROM "Admin".product_images WHERE product_id = $1 AND is_primary = TRUE LIMIT 1',
      [parsedProductId]
    );
    let hasPrimary = primaryCheck.rows.length > 0;

    const orderResult = await client.query(
      'SELECT COALESCE(MAX(display_order), -1)::int AS max_order FROM "Admin".product_images WHERE product_id = $1',
      [parsedProductId]
    );
    let nextOrder = Number(orderResult.rows[0]?.max_order ?? -1) + 1;

    const inserted = [];
    for (const file of files) {
      const isPrimary = !hasPrimary;
      hasPrimary = true;

      const imageName = (file.originalname || file.filename).slice(0, 255);
      const imagePath = `/uploads/products/${file.filename}`;

      const insertRes = await client.query(
        `INSERT INTO "Admin".product_images
          (product_id, image_name, image_path, is_primary, display_order, is_active, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, TRUE, NOW(), NOW())
         RETURNING id, product_id, image_name, image_path, is_primary, display_order, is_active, created_at, updated_at`,
        [parsedProductId, imageName, imagePath, isPrimary, nextOrder]
      );

      nextOrder += 1;
      inserted.push(
        formatImageRow({
          ...insertRes.rows[0],
          product_name: product.product_name,
          product_code: product.product_code,
        })
      );
    }

    await client.query('COMMIT');
    return inserted;
  } catch (err) {
    await client.query('ROLLBACK');
    for (const file of files) {
      removeDiskFileSafe(`/uploads/products/${file.filename}`);
    }
    throw err;
  } finally {
    client.release();
  }
}

async function updateImage(id, { image_name, display_order, is_active }) {
  const existing = await getProductImageById(id);
  if (!existing) {
    throw new AuthError('Product image not found.', 404);
  }

  const cleanName =
    typeof image_name === 'string' && image_name.trim()
      ? image_name.trim().slice(0, 255)
      : existing.image_name;
  const cleanOrder =
    display_order !== undefined && Number.isInteger(Number(display_order))
      ? Number(display_order)
      : existing.display_order;
  const cleanActive =
    typeof is_active === 'boolean' ? is_active : existing.is_active;

  const result = await query(
    `UPDATE "Admin".product_images
     SET image_name = $1,
         display_order = $2,
         is_active = $3,
         updated_at = NOW()
     WHERE id = $4
     RETURNING id, product_id, image_name, image_path, is_primary, display_order, is_active, created_at, updated_at`,
    [cleanName, cleanOrder, cleanActive, id]
  );

  return formatImageRow({
    ...result.rows[0],
    product_name: existing.product_name,
    product_code: existing.product_code,
  });
}

async function setPrimaryImage(id) {
  const existing = await getProductImageById(id);
  if (!existing) {
    throw new AuthError('Product image not found.', 404);
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(
      'UPDATE "Admin".product_images SET is_primary = FALSE, updated_at = NOW() WHERE product_id = $1 AND is_primary = TRUE',
      [existing.product_id]
    );
    const result = await client.query(
      `UPDATE "Admin".product_images
       SET is_primary = TRUE, updated_at = NOW()
       WHERE id = $1
       RETURNING id, product_id, image_name, image_path, is_primary, display_order, is_active, created_at, updated_at`,
      [id]
    );
    await client.query('COMMIT');

    return formatImageRow({
      ...result.rows[0],
      product_name: existing.product_name,
      product_code: existing.product_code,
    });
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

async function reorderImages(productId, orderedIds) {
  const parsedProductId = Number(productId);
  if (!Number.isInteger(parsedProductId) || parsedProductId <= 0) {
    throw new AuthError('Valid product_id is required.', 400);
  }
  if (!Array.isArray(orderedIds) || orderedIds.length === 0) {
    throw new AuthError('orderedIds array is required.', 400);
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    for (let index = 0; index < orderedIds.length; index += 1) {
      const imageId = Number(orderedIds[index]);
      if (!Number.isInteger(imageId) || imageId <= 0) {
        throw new AuthError('All image IDs must be valid integers.', 400);
      }
      await client.query(
        'UPDATE "Admin".product_images SET display_order = $1, updated_at = NOW() WHERE id = $2 AND product_id = $3',
        [index, imageId, parsedProductId]
      );
    }
    await client.query('COMMIT');
    return listProductImages({ productId: parsedProductId });
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

async function deleteImage(id) {
  const existing = await getProductImageById(id);
  if (!existing) {
    throw new AuthError('Product image not found.', 404);
  }

  await query('DELETE FROM "Admin".product_images WHERE id = $1', [id]);
  removeDiskFileSafe(existing.image_path);

  // If primary image was deleted, promote next active image if any exists
  if (existing.is_primary) {
    const nextRes = await query(
      `SELECT id FROM "Admin".product_images
       WHERE product_id = $1
       ORDER BY display_order ASC, id ASC
       LIMIT 1`,
      [existing.product_id]
    );
    if (nextRes.rows.length > 0) {
      await query(
        'UPDATE "Admin".product_images SET is_primary = TRUE, updated_at = NOW() WHERE id = $1',
        [nextRes.rows[0].id]
      );
    }
  }

  return { id: existing.id };
}

module.exports = {
  listProductImages,
  getProductImageById,
  uploadImages,
  updateImage,
  setPrimaryImage,
  reorderImages,
  deleteImage,
};
