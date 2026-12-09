const fs = require('node:fs');
const path = require('node:path');
const { query } = require('../config/db');
const { AuthError } = require('./authService');

const UPLOADS_BASE_DIR = path.resolve(__dirname, '..', 'uploads');

function formatTextureRow(row) {
  return {
    id: Number(row.id),
    texture_code: row.texture_code,
    texture_name: row.texture_name,
    texture_path: row.texture_path,
    texture_type: row.texture_type ?? 'Albedo',
    description: row.description ?? '',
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
    `SELECT texture_code
     FROM "Admin".texture_assets
     WHERE texture_code ~ '^TEX-[0-9]+$'
     ORDER BY CAST(SUBSTRING(texture_code FROM 5) AS INTEGER) DESC
     LIMIT 1`
  );
  if (result.rows.length === 0) {
    return 'TEX-001';
  }
  const lastCode = result.rows[0].texture_code;
  const num = Number.parseInt(lastCode.slice(4), 10) || 0;
  return `TEX-${String(num + 1).padStart(3, '0')}`;
}

async function listTextureAssets({ search, type, status } = {}) {
  const conditions = [];
  const params = [];

  if (typeof search === 'string' && search.trim()) {
    params.push(`%${search.trim()}%`);
    conditions.push(
      `(texture_name ILIKE $${params.length} OR texture_code ILIKE $${params.length})`
    );
  }

  if (typeof type === 'string' && type.trim()) {
    params.push(type.trim());
    conditions.push(`LOWER(texture_type) = LOWER($${params.length})`);
  }

  if (status === 'active' || status === 'true') {
    conditions.push('is_active = TRUE');
  } else if (status === 'inactive' || status === 'false') {
    conditions.push('is_active = FALSE');
  }

  const whereClause =
    conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const result = await query(
    `SELECT id, texture_code, texture_name, texture_path, texture_type, description, is_active, created_at, updated_at
     FROM "Admin".texture_assets
     ${whereClause}
     ORDER BY id ASC`,
    params
  );

  return result.rows.map(formatTextureRow);
}

async function getTextureAssetById(id) {
  const result = await query(
    `SELECT id, texture_code, texture_name, texture_path, texture_type, description, is_active, created_at, updated_at
     FROM "Admin".texture_assets
     WHERE id = $1
     LIMIT 1`,
    [id]
  );
  return result.rows[0] ? formatTextureRow(result.rows[0]) : null;
}

async function createTextureAsset({
  texture_code,
  texture_name,
  texture_type = 'Albedo',
  description = '',
  is_active = true,
  file,
}) {
  const uploadedPath = file ? `/uploads/textures/${file.filename}` : null;

  try {
    if (!file) {
      throw new AuthError('Texture image file is required.', 400);
    }

    const cleanName =
      typeof texture_name === 'string' ? texture_name.trim() : '';
    const cleanType =
      typeof texture_type === 'string' && texture_type.trim()
        ? texture_type.trim()
        : 'Albedo';
    const cleanDescription =
      typeof description === 'string' ? description.trim() : '';
    const activeBool =
      is_active === true || is_active === 'true' || is_active === '1';

    let cleanCode =
      typeof texture_code === 'string'
        ? texture_code.trim().toUpperCase()
        : '';
    if (!cleanCode) {
      cleanCode = await generateNextCode();
    }

    if (cleanCode.length > 50 || !/^[A-Z0-9_-]+$/.test(cleanCode)) {
      throw new AuthError(
        'Texture code must contain only uppercase letters, numbers, hyphens, or underscores (max 50 chars).',
        400
      );
    }
    if (!cleanName || cleanName.length > 150) {
      throw new AuthError(
        'Texture name is required and must be at most 150 characters.',
        400
      );
    }

    const duplicate = await query(
      'SELECT id FROM "Admin".texture_assets WHERE UPPER(texture_code) = UPPER($1) LIMIT 1',
      [cleanCode]
    );
    if (duplicate.rows.length > 0) {
      throw new AuthError(`Texture code "${cleanCode}" already exists.`, 409);
    }

    const result = await query(
      `INSERT INTO "Admin".texture_assets
        (texture_code, texture_name, texture_path, texture_type, description, is_active, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, NOW(), NOW())
       RETURNING id, texture_code, texture_name, texture_path, texture_type, description, is_active, created_at, updated_at`,
      [cleanCode, cleanName, uploadedPath, cleanType, cleanDescription, activeBool]
    );

    return formatTextureRow(result.rows[0]);
  } catch (err) {
    if (uploadedPath) {
      removeDiskFileSafe(uploadedPath);
    }
    throw err;
  }
}

async function updateTextureAsset(
  id,
  {
    texture_code,
    texture_name,
    texture_type = 'Albedo',
    description = '',
    is_active = true,
    file,
  }
) {
  const newUploadedPath = file ? `/uploads/textures/${file.filename}` : null;

  try {
    const existing = await getTextureAssetById(id);
    if (!existing) {
      throw new AuthError('Texture asset not found.', 404);
    }

    const cleanCode =
      typeof texture_code === 'string'
        ? texture_code.trim().toUpperCase()
        : '';
    const cleanName =
      typeof texture_name === 'string' ? texture_name.trim() : '';
    const cleanType =
      typeof texture_type === 'string' && texture_type.trim()
        ? texture_type.trim()
        : 'Albedo';
    const cleanDescription =
      typeof description === 'string' ? description.trim() : '';
    const activeBool =
      is_active === true || is_active === 'true' || is_active === '1';

    if (!cleanCode || cleanCode.length > 50 || !/^[A-Z0-9_-]+$/.test(cleanCode)) {
      throw new AuthError(
        'Texture code must contain only uppercase letters, numbers, hyphens, or underscores (max 50 chars).',
        400
      );
    }
    if (!cleanName || cleanName.length > 150) {
      throw new AuthError(
        'Texture name is required and must be at most 150 characters.',
        400
      );
    }

    const duplicate = await query(
      'SELECT id FROM "Admin".texture_assets WHERE UPPER(texture_code) = UPPER($1) AND id <> $2 LIMIT 1',
      [cleanCode, id]
    );
    if (duplicate.rows.length > 0) {
      throw new AuthError(`Texture code "${cleanCode}" already exists.`, 409);
    }

    const finalPath = newUploadedPath || existing.texture_path;
    const result = await query(
      `UPDATE "Admin".texture_assets
       SET texture_code = $1,
           texture_name = $2,
           texture_path = $3,
           texture_type = $4,
           description = $5,
           is_active = $6,
           updated_at = NOW()
       WHERE id = $7
       RETURNING id, texture_code, texture_name, texture_path, texture_type, description, is_active, created_at, updated_at`,
      [
        cleanCode,
        cleanName,
        finalPath,
        cleanType,
        cleanDescription,
        activeBool,
        id,
      ]
    );

    if (newUploadedPath && existing.texture_path !== newUploadedPath) {
      removeDiskFileSafe(existing.texture_path);
    }

    return formatTextureRow(result.rows[0]);
  } catch (err) {
    if (newUploadedPath) {
      removeDiskFileSafe(newUploadedPath);
    }
    throw err;
  }
}

async function deleteTextureAsset(id) {
  const existing = await getTextureAssetById(id);
  if (!existing) {
    throw new AuthError('Texture asset not found.', 404);
  }

  await query('DELETE FROM "Admin".texture_assets WHERE id = $1', [id]);
  removeDiskFileSafe(existing.texture_path);
  return { id: existing.id };
}

module.exports = {
  generateNextCode,
  listTextureAssets,
  getTextureAssetById,
  createTextureAsset,
  updateTextureAsset,
  deleteTextureAsset,
};
