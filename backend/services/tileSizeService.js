const { query } = require('../config/db');
const { AuthError } = require('./authService');

const ALLOWED_UNITS = ['MM', 'CM'];

function formatTileSizeRow(row) {
  return {
    id: Number(row.id),
    size_code: row.size_code,
    size_name: row.size_name,
    length: Number(row.length),
    width: Number(row.width),
    measurement_unit: row.measurement_unit,
    description: row.description ?? '',
    is_active: Boolean(row.is_active),
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

function validateTileSizePayload({
  size_code,
  size_name,
  length,
  width,
  measurement_unit = 'MM',
  description = '',
  is_active = true,
}) {
  const cleanCode =
    typeof size_code === 'string' ? size_code.trim().toUpperCase() : '';
  const cleanName = typeof size_name === 'string' ? size_name.trim() : '';
  const numLength = Number(length);
  const numWidth = Number(width);
  const cleanUnit =
    typeof measurement_unit === 'string'
      ? measurement_unit.trim().toUpperCase()
      : 'MM';
  const cleanDescription =
    typeof description === 'string' ? description.trim() : '';

  if (cleanCode && (cleanCode.length > 50 || !/^[A-Z0-9_-]+$/.test(cleanCode))) {
    throw new AuthError(
      'Size code must contain only uppercase letters, numbers, hyphens, or underscores (max 50 chars).',
      400
    );
  }
  if (!cleanName || cleanName.length > 100) {
    throw new AuthError(
      'Size name is required and must be at most 100 characters.',
      400
    );
  }
  if (!Number.isFinite(numLength) || numLength <= 0) {
    throw new AuthError('Length must be a positive number greater than 0.', 400);
  }
  if (!Number.isFinite(numWidth) || numWidth <= 0) {
    throw new AuthError('Width must be a positive number greater than 0.', 400);
  }
  if (!ALLOWED_UNITS.includes(cleanUnit)) {
    throw new AuthError('Measurement unit must be MM or CM.', 400);
  }

  return {
    size_code: cleanCode,
    size_name: cleanName,
    length: Number(numLength.toFixed(2)),
    width: Number(numWidth.toFixed(2)),
    measurement_unit: cleanUnit,
    description: cleanDescription,
    is_active: Boolean(is_active),
  };
}

async function generateNextCode() {
  const result = await query(
    `SELECT size_code
     FROM "Admin".tile_sizes
     WHERE size_code ~ '^SIZE-[0-9]+$'
     ORDER BY CAST(SUBSTRING(size_code FROM 6) AS INTEGER) DESC
     LIMIT 1`
  );
  if (result.rows.length === 0) {
    return 'SIZE-001';
  }
  const lastCode = result.rows[0].size_code;
  const num = Number.parseInt(lastCode.slice(5), 10) || 0;
  return `SIZE-${String(num + 1).padStart(3, '0')}`;
}

async function listTileSizes({ search, status, unit } = {}) {
  const conditions = [];
  const params = [];

  if (typeof search === 'string' && search.trim()) {
    params.push(`%${search.trim()}%`);
    conditions.push(
      `(size_name ILIKE $${params.length} OR size_code ILIKE $${params.length})`
    );
  }

  if (status === 'active' || status === 'true') {
    conditions.push('is_active = TRUE');
  } else if (status === 'inactive' || status === 'false') {
    conditions.push('is_active = FALSE');
  }

  if (typeof unit === 'string' && ALLOWED_UNITS.includes(unit.trim().toUpperCase())) {
    params.push(unit.trim().toUpperCase());
    conditions.push(`measurement_unit = $${params.length}`);
  }

  const whereClause =
    conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const result = await query(
    `SELECT id, size_code, size_name, length, width, measurement_unit, description, is_active, created_at, updated_at
     FROM "Admin".tile_sizes
     ${whereClause}
     ORDER BY id ASC`,
    params
  );

  return result.rows.map(formatTileSizeRow);
}

async function getTileSizeById(id) {
  const result = await query(
    `SELECT id, size_code, size_name, length, width, measurement_unit, description, is_active, created_at, updated_at
     FROM "Admin".tile_sizes
     WHERE id = $1
     LIMIT 1`,
    [id]
  );
  return result.rows[0] ? formatTileSizeRow(result.rows[0]) : null;
}

async function createTileSize(payload) {
  const validated = validateTileSizePayload(payload);
  const code = validated.size_code || (await generateNextCode());

  const duplicate = await query(
    'SELECT id FROM "Admin".tile_sizes WHERE UPPER(size_code) = UPPER($1) LIMIT 1',
    [code]
  );
  if (duplicate.rows.length > 0) {
    throw new AuthError(`Size code "${code}" already exists.`, 409);
  }

  const result = await query(
    `INSERT INTO "Admin".tile_sizes
      (size_code, size_name, length, width, measurement_unit, description, is_active, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), NOW())
     RETURNING id, size_code, size_name, length, width, measurement_unit, description, is_active, created_at, updated_at`,
    [
      code,
      validated.size_name,
      validated.length,
      validated.width,
      validated.measurement_unit,
      validated.description,
      validated.is_active,
    ]
  );

  return formatTileSizeRow(result.rows[0]);
}

async function updateTileSize(id, payload) {
  const existing = await getTileSizeById(id);
  if (!existing) {
    throw new AuthError('Tile size not found.', 404);
  }

  const validated = validateTileSizePayload(payload);
  if (!validated.size_code) {
    throw new AuthError('Size code is required.', 400);
  }

  const duplicate = await query(
    'SELECT id FROM "Admin".tile_sizes WHERE UPPER(size_code) = UPPER($1) AND id <> $2 LIMIT 1',
    [validated.size_code, id]
  );
  if (duplicate.rows.length > 0) {
    throw new AuthError(`Size code "${validated.size_code}" already exists.`, 409);
  }

  const result = await query(
    `UPDATE "Admin".tile_sizes
     SET size_code = $1,
         size_name = $2,
         length = $3,
         width = $4,
         measurement_unit = $5,
         description = $6,
         is_active = $7,
         updated_at = NOW()
     WHERE id = $8
     RETURNING id, size_code, size_name, length, width, measurement_unit, description, is_active, created_at, updated_at`,
    [
      validated.size_code,
      validated.size_name,
      validated.length,
      validated.width,
      validated.measurement_unit,
      validated.description,
      validated.is_active,
      id,
    ]
  );

  return formatTileSizeRow(result.rows[0]);
}

async function deleteTileSize(id) {
  const existing = await getTileSizeById(id);
  if (!existing) {
    throw new AuthError('Tile size not found.', 404);
  }

  await query('DELETE FROM "Admin".tile_sizes WHERE id = $1', [id]);
  return { id: existing.id };
}

module.exports = {
  generateNextCode,
  listTileSizes,
  getTileSizeById,
  createTileSize,
  updateTileSize,
  deleteTileSize,
};
