const { query } = require('../config/db');
const { AuthError } = require('./authService');

function formatUomRow(row) {
  return {
    id: Number(row.id),
    unit_code: row.unit_code,
    unit_name: row.unit_name,
    unit_symbol: row.unit_symbol,
    description: row.description ?? '',
    is_active: Boolean(row.is_active),
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

function validateUomPayload({
  unit_code,
  unit_name,
  unit_symbol,
  description = '',
  is_active = true,
}) {
  const cleanCode =
    typeof unit_code === 'string' ? unit_code.trim().toUpperCase() : '';
  const cleanName = typeof unit_name === 'string' ? unit_name.trim() : '';
  const cleanSymbol =
    typeof unit_symbol === 'string' ? unit_symbol.trim() : '';
  const cleanDescription =
    typeof description === 'string' ? description.trim() : '';

  if (cleanCode && (cleanCode.length > 30 || !/^[A-Z0-9_-]+$/.test(cleanCode))) {
    throw new AuthError(
      'Unit code must contain only uppercase letters, numbers, hyphens, or underscores (max 30 chars).',
      400
    );
  }
  if (!cleanName || cleanName.length > 100) {
    throw new AuthError(
      'Unit name is required and must be at most 100 characters.',
      400
    );
  }
  if (!cleanSymbol || cleanSymbol.length > 20) {
    throw new AuthError(
      'Unit symbol is required and must be at most 20 characters.',
      400
    );
  }

  return {
    unit_code: cleanCode,
    unit_name: cleanName,
    unit_symbol: cleanSymbol,
    description: cleanDescription,
    is_active: Boolean(is_active),
  };
}

async function generateNextCode() {
  const result = await query(
    `SELECT unit_code
     FROM "Admin".units_of_measurement
     WHERE unit_code ~ '^UOM-[0-9]+$'
     ORDER BY CAST(SUBSTRING(unit_code FROM 5) AS INTEGER) DESC
     LIMIT 1`
  );
  if (result.rows.length === 0) {
    return 'UOM-001';
  }
  const lastCode = result.rows[0].unit_code;
  const num = Number.parseInt(lastCode.slice(4), 10) || 0;
  return `UOM-${String(num + 1).padStart(3, '0')}`;
}

async function listUoms({ search, status } = {}) {
  const conditions = [];
  const params = [];

  if (typeof search === 'string' && search.trim()) {
    params.push(`%${search.trim()}%`);
    conditions.push(
      `(unit_name ILIKE $${params.length} OR unit_code ILIKE $${params.length} OR unit_symbol ILIKE $${params.length})`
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
    `SELECT id, unit_code, unit_name, unit_symbol, description, is_active, created_at, updated_at
     FROM "Admin".units_of_measurement
     ${whereClause}
     ORDER BY id ASC`,
    params
  );

  return result.rows.map(formatUomRow);
}

async function getUomById(id) {
  const result = await query(
    `SELECT id, unit_code, unit_name, unit_symbol, description, is_active, created_at, updated_at
     FROM "Admin".units_of_measurement
     WHERE id = $1
     LIMIT 1`,
    [id]
  );
  return result.rows[0] ? formatUomRow(result.rows[0]) : null;
}

async function createUom(payload) {
  const validated = validateUomPayload(payload);
  const code = validated.unit_code || (await generateNextCode());

  const duplicate = await query(
    'SELECT id FROM "Admin".units_of_measurement WHERE UPPER(unit_code) = UPPER($1) LIMIT 1',
    [code]
  );
  if (duplicate.rows.length > 0) {
    throw new AuthError(`Unit code "${code}" already exists.`, 409);
  }

  const result = await query(
    `INSERT INTO "Admin".units_of_measurement
      (unit_code, unit_name, unit_symbol, description, is_active, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, NOW(), NOW())
     RETURNING id, unit_code, unit_name, unit_symbol, description, is_active, created_at, updated_at`,
    [
      code,
      validated.unit_name,
      validated.unit_symbol,
      validated.description,
      validated.is_active,
    ]
  );

  return formatUomRow(result.rows[0]);
}

async function updateUom(id, payload) {
  const existing = await getUomById(id);
  if (!existing) {
    throw new AuthError('Unit of measurement not found.', 404);
  }

  const validated = validateUomPayload(payload);
  if (!validated.unit_code) {
    throw new AuthError('Unit code is required.', 400);
  }

  const duplicate = await query(
    'SELECT id FROM "Admin".units_of_measurement WHERE UPPER(unit_code) = UPPER($1) AND id <> $2 LIMIT 1',
    [validated.unit_code, id]
  );
  if (duplicate.rows.length > 0) {
    throw new AuthError(
      `Unit code "${validated.unit_code}" already exists.`,
      409
    );
  }

  const result = await query(
    `UPDATE "Admin".units_of_measurement
     SET unit_code = $1,
         unit_name = $2,
         unit_symbol = $3,
         description = $4,
         is_active = $5,
         updated_at = NOW()
     WHERE id = $6
     RETURNING id, unit_code, unit_name, unit_symbol, description, is_active, created_at, updated_at`,
    [
      validated.unit_code,
      validated.unit_name,
      validated.unit_symbol,
      validated.description,
      validated.is_active,
      id,
    ]
  );

  return formatUomRow(result.rows[0]);
}

async function deleteUom(id) {
  const existing = await getUomById(id);
  if (!existing) {
    throw new AuthError('Unit of measurement not found.', 404);
  }

  await query('DELETE FROM "Admin".units_of_measurement WHERE id = $1', [id]);
  return { id: existing.id };
}

module.exports = {
  generateNextCode,
  listUoms,
  getUomById,
  createUom,
  updateUom,
  deleteUom,
};
