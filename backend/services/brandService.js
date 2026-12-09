const fs = require('node:fs');
const path = require('node:path');
const { query } = require('../config/db');
const { AuthError } = require('./authService');

const UPLOADS_BASE_DIR = path.resolve(__dirname, '..', 'uploads');

function formatBrandRow(row) {
  return {
    id: Number(row.id),
    brand_code: row.brand_code,
    brand_name: row.brand_name,
    description: row.description ?? '',
    brand_logo_path: row.brand_logo_path ?? '',
    is_active: Boolean(row.is_active),
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

function removeDiskFileSafe(relativePath) {
  if (!relativePath || typeof relativePath !== 'string') return;
  const normalized = relativePath.replace(/^\/+uploads\/+/, '');
  const resolved = path.resolve(UPLOADS_BASE_DIR, normalized);
  if (!resolved.startsWith(UPLOADS_BASE_DIR)) return;
  if (fs.existsSync(resolved)) {
    try {
      fs.unlinkSync(resolved);
    } catch {
      // Best-effort cleanup
    }
  }
}

async function generateNextCode() {
  const result = await query(
    `SELECT brand_code
     FROM "Admin".brands
     WHERE brand_code ~ '^BRD-[0-9]+$'
     ORDER BY CAST(SUBSTRING(brand_code FROM 5) AS INTEGER) DESC
     LIMIT 1`
  );
  if (result.rows.length === 0) {
    return 'BRD-001';
  }
  const lastCode = result.rows[0].brand_code;
  const num = Number.parseInt(lastCode.slice(4), 10) || 0;
  return `BRD-${String(num + 1).padStart(3, '0')}`;
}

async function listBrands({ search, status } = {}) {
  const conditions = [];
  const params = [];

  if (typeof search === 'string' && search.trim()) {
    params.push(`%${search.trim()}%`);
    conditions.push(
      `(brand_name ILIKE $${params.length} OR brand_code ILIKE $${params.length})`
    );
  }

  if (status === 'active' || status === 'true') {
    conditions.push('is_active = TRUE');
  } else if (status === 'inactive' || status === 'false') {
    conditions.push('is_active = FALSE');
  }

  const whereClause =
    conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const result = await query(
    `SELECT id, brand_code, brand_name, description, brand_logo_path, is_active, created_at, updated_at
     FROM "Admin".brands
     ${whereClause}
     ORDER BY id ASC`,
    params
  );

  return result.rows.map(formatBrandRow);
}

async function getBrandById(id) {
  const result = await query(
    `SELECT id, brand_code, brand_name, description, brand_logo_path, is_active, created_at, updated_at
     FROM "Admin".brands
     WHERE id = $1
     LIMIT 1`,
    [id]
  );
  return result.rows[0] ? formatBrandRow(result.rows[0]) : null;
}

async function createBrand({
  brand_code,
  brand_name,
  description = '',
  is_active = true,
  file,
}) {
  const uploadedPath = file ? `/uploads/brands/${file.filename}` : '';

  try {
    const cleanName = typeof brand_name === 'string' ? brand_name.trim() : '';
    const cleanDescription =
      typeof description === 'string' ? description.trim() : '';
    const activeBool =
      is_active === true || is_active === 'true' || is_active === '1';

    let cleanCode =
      typeof brand_code === 'string' ? brand_code.trim().toUpperCase() : '';
    if (!cleanCode) {
      cleanCode = await generateNextCode();
    }

    if (cleanCode.length > 50 || !/^[A-Z0-9_-]+$/.test(cleanCode)) {
      throw new AuthError(
        'Brand code must contain only uppercase letters, numbers, hyphens, or underscores (max 50 chars).',
        400
      );
    }
    if (!cleanName || cleanName.length > 150) {
      throw new AuthError(
        'Brand name is required and must be at most 150 characters.',
        400
      );
    }

    const duplicate = await query(
      'SELECT id FROM "Admin".brands WHERE UPPER(brand_code) = UPPER($1) LIMIT 1',
      [cleanCode]
    );
    if (duplicate.rows.length > 0) {
      throw new AuthError(`Brand code "${cleanCode}" already exists.`, 409);
    }

    const result = await query(
      `INSERT INTO "Admin".brands
        (brand_code, brand_name, description, brand_logo_path, is_active, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, NOW(), NOW())
       RETURNING id, brand_code, brand_name, description, brand_logo_path, is_active, created_at, updated_at`,
      [cleanCode, cleanName, cleanDescription, uploadedPath, activeBool]
    );

    return formatBrandRow(result.rows[0]);
  } catch (err) {
    if (uploadedPath) {
      removeDiskFileSafe(uploadedPath);
    }
    throw err;
  }
}

async function updateBrand(
  id,
  { brand_code, brand_name, description = '', is_active = true, file }
) {
  const newUploadedPath = file ? `/uploads/brands/${file.filename}` : null;

  try {
    const existing = await getBrandById(id);
    if (!existing) {
      throw new AuthError('Brand not found.', 404);
    }

    const cleanCode =
      typeof brand_code === 'string' ? brand_code.trim().toUpperCase() : '';
    const cleanName = typeof brand_name === 'string' ? brand_name.trim() : '';
    const cleanDescription =
      typeof description === 'string' ? description.trim() : '';
    const activeBool =
      is_active === true || is_active === 'true' || is_active === '1';

    if (!cleanCode || cleanCode.length > 50 || !/^[A-Z0-9_-]+$/.test(cleanCode)) {
      throw new AuthError(
        'Brand code must contain only uppercase letters, numbers, hyphens, or underscores (max 50 chars).',
        400
      );
    }
    if (!cleanName || cleanName.length > 150) {
      throw new AuthError(
        'Brand name is required and must be at most 150 characters.',
        400
      );
    }

    const duplicate = await query(
      'SELECT id FROM "Admin".brands WHERE UPPER(brand_code) = UPPER($1) AND id <> $2 LIMIT 1',
      [cleanCode, id]
    );
    if (duplicate.rows.length > 0) {
      throw new AuthError(`Brand code "${cleanCode}" already exists.`, 409);
    }

    const finalLogoPath =
      newUploadedPath !== null ? newUploadedPath : existing.brand_logo_path;

    const result = await query(
      `UPDATE "Admin".brands
       SET brand_code = $1,
           brand_name = $2,
           description = $3,
           brand_logo_path = $4,
           is_active = $5,
           updated_at = NOW()
       WHERE id = $6
       RETURNING id, brand_code, brand_name, description, brand_logo_path, is_active, created_at, updated_at`,
      [cleanCode, cleanName, cleanDescription, finalLogoPath, activeBool, id]
    );

    if (
      newUploadedPath &&
      existing.brand_logo_path &&
      existing.brand_logo_path !== newUploadedPath
    ) {
      removeDiskFileSafe(existing.brand_logo_path);
    }

    return formatBrandRow(result.rows[0]);
  } catch (err) {
    if (newUploadedPath) {
      removeDiskFileSafe(newUploadedPath);
    }
    throw err;
  }
}

async function deleteBrand(id) {
  const existing = await getBrandById(id);
  if (!existing) {
    throw new AuthError('Brand not found.', 404);
  }

  await query('DELETE FROM "Admin".brands WHERE id = $1', [id]);
  if (existing.brand_logo_path) {
    removeDiskFileSafe(existing.brand_logo_path);
  }
  return { id: existing.id };
}

module.exports = {
  generateNextCode,
  listBrands,
  getBrandById,
  createBrand,
  updateBrand,
  deleteBrand,
};
