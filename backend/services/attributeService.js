const { query } = require('../config/db');
const { AuthError } = require('./authService');

function formatAttributeRow(row) {
  return {
    id: Number(row.id),
    attribute_code: row.attribute_code,
    attribute_name: row.attribute_name,
    attribute_type: row.attribute_type,
    description: row.description ?? '',
    is_active: Boolean(row.is_active),
    values_count:
      row.values_count !== undefined ? Number(row.values_count) : undefined,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

function formatValueRow(row) {
  return {
    id: Number(row.id),
    attribute_id: Number(row.attribute_id),
    value_label: row.value_label,
    value_code: row.value_code,
    sort_order: Number(row.sort_order ?? 0),
    is_active: Boolean(row.is_active),
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

async function generateNextCode() {
  const result = await query(
    `SELECT attribute_code
     FROM "Admin".attributes
     WHERE attribute_code ~ '^ATTR-[0-9]+$'
     ORDER BY CAST(SUBSTRING(attribute_code FROM 6) AS INTEGER) DESC
     LIMIT 1`
  );
  if (result.rows.length === 0) {
    return 'ATTR-001';
  }
  const lastCode = result.rows[0].attribute_code;
  const num = Number.parseInt(lastCode.slice(5), 10) || 0;
  return `ATTR-${String(num + 1).padStart(3, '0')}`;
}

async function listAttributeTypes() {
  const result = await query(
    `SELECT DISTINCT attribute_type
     FROM "Admin".attributes
     WHERE TRIM(attribute_type) <> ''
     ORDER BY attribute_type ASC`
  );
  return result.rows.map((r) => r.attribute_type);
}

async function listAttributes({ search, type, status } = {}) {
  const conditions = [];
  const params = [];

  if (typeof search === 'string' && search.trim()) {
    params.push(`%${search.trim()}%`);
    conditions.push(
      `(a.attribute_name ILIKE $${params.length} OR a.attribute_code ILIKE $${params.length})`
    );
  }

  if (typeof type === 'string' && type.trim()) {
    params.push(type.trim());
    conditions.push(`LOWER(a.attribute_type) = LOWER($${params.length})`);
  }

  if (status === 'active' || status === 'true') {
    conditions.push('a.is_active = TRUE');
  } else if (status === 'inactive' || status === 'false') {
    conditions.push('a.is_active = FALSE');
  }

  const whereClause =
    conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const sql = `
    SELECT
      a.id,
      a.attribute_code,
      a.attribute_name,
      a.attribute_type,
      a.description,
      a.is_active,
      a.created_at,
      a.updated_at,
      COUNT(av.id)::int AS values_count
    FROM "Admin".attributes a
    LEFT JOIN "Admin".attribute_values av ON av.attribute_id = a.id
    ${whereClause}
    GROUP BY a.id
    ORDER BY a.id ASC
  `;

  const result = await query(sql, params);
  return result.rows.map(formatAttributeRow);
}

async function getAttributeById(id) {
  const attrResult = await query(
    `SELECT id, attribute_code, attribute_name, attribute_type, description, is_active, created_at, updated_at
     FROM "Admin".attributes
     WHERE id = $1
     LIMIT 1`,
    [id]
  );

  if (attrResult.rows.length === 0) {
    return null;
  }

  const valuesResult = await query(
    `SELECT id, attribute_id, value_label, value_code, sort_order, is_active, created_at, updated_at
     FROM "Admin".attribute_values
     WHERE attribute_id = $1
     ORDER BY sort_order ASC, id ASC`,
    [id]
  );

  return {
    ...formatAttributeRow(attrResult.rows[0]),
    values: valuesResult.rows.map(formatValueRow),
  };
}

async function createAttribute({
  attribute_code,
  attribute_name,
  attribute_type,
  description = '',
  is_active = true,
}) {
  const cleanName =
    typeof attribute_name === 'string' ? attribute_name.trim() : '';
  const cleanType =
    typeof attribute_type === 'string' ? attribute_type.trim() : '';
  const cleanDescription =
    typeof description === 'string' ? description.trim() : '';

  let cleanCode =
    typeof attribute_code === 'string'
      ? attribute_code.trim().toUpperCase()
      : '';

  if (!cleanCode) {
    cleanCode = await generateNextCode();
  }

  if (cleanCode.length > 50 || !/^[A-Z0-9_-]+$/.test(cleanCode)) {
    throw new AuthError(
      'Attribute code must contain only uppercase letters, numbers, hyphens, or underscores (max 50 chars).',
      400
    );
  }
  if (!cleanName || cleanName.length > 100) {
    throw new AuthError(
      'Attribute name is required and must be at most 100 characters.',
      400
    );
  }
  if (!cleanType || cleanType.length > 50) {
    throw new AuthError(
      'Attribute type is required and must be at most 50 characters.',
      400
    );
  }

  const existingCode = await query(
    'SELECT id FROM "Admin".attributes WHERE UPPER(attribute_code) = UPPER($1) LIMIT 1',
    [cleanCode]
  );
  if (existingCode.rows.length > 0) {
    throw new AuthError(
      `Attribute code "${cleanCode}" already exists.`,
      409
    );
  }

  const result = await query(
    `INSERT INTO "Admin".attributes
      (attribute_code, attribute_name, attribute_type, description, is_active, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, NOW(), NOW())
     RETURNING id, attribute_code, attribute_name, attribute_type, description, is_active, created_at, updated_at`,
    [cleanCode, cleanName, cleanType, cleanDescription, Boolean(is_active)]
  );

  return {
    ...formatAttributeRow(result.rows[0]),
    values_count: 0,
  };
}

async function updateAttribute(
  id,
  { attribute_code, attribute_name, attribute_type, description = '', is_active = true }
) {
  const existing = await getAttributeById(id);
  if (!existing) {
    throw new AuthError('Attribute not found.', 404);
  }

  const cleanCode =
    typeof attribute_code === 'string'
      ? attribute_code.trim().toUpperCase()
      : '';
  const cleanName =
    typeof attribute_name === 'string' ? attribute_name.trim() : '';
  const cleanType =
    typeof attribute_type === 'string' ? attribute_type.trim() : '';
  const cleanDescription =
    typeof description === 'string' ? description.trim() : '';

  if (!cleanCode || cleanCode.length > 50 || !/^[A-Z0-9_-]+$/.test(cleanCode)) {
    throw new AuthError(
      'Attribute code must contain only uppercase letters, numbers, hyphens, or underscores (max 50 chars).',
      400
    );
  }
  if (!cleanName || cleanName.length > 100) {
    throw new AuthError(
      'Attribute name is required and must be at most 100 characters.',
      400
    );
  }
  if (!cleanType || cleanType.length > 50) {
    throw new AuthError(
      'Attribute type is required and must be at most 50 characters.',
      400
    );
  }

  const duplicate = await query(
    'SELECT id FROM "Admin".attributes WHERE UPPER(attribute_code) = UPPER($1) AND id <> $2 LIMIT 1',
    [cleanCode, id]
  );
  if (duplicate.rows.length > 0) {
    throw new AuthError(
      `Attribute code "${cleanCode}" already exists.`,
      409
    );
  }

  const result = await query(
    `UPDATE "Admin".attributes
     SET attribute_code = $1,
         attribute_name = $2,
         attribute_type = $3,
         description = $4,
         is_active = $5,
         updated_at = NOW()
     WHERE id = $6
     RETURNING id, attribute_code, attribute_name, attribute_type, description, is_active, created_at, updated_at`,
    [cleanCode, cleanName, cleanType, cleanDescription, Boolean(is_active), id]
  );

  return formatAttributeRow(result.rows[0]);
}

async function deleteAttribute(id) {
  const existing = await getAttributeById(id);
  if (!existing) {
    throw new AuthError('Attribute not found.', 404);
  }

  await query('DELETE FROM "Admin".attributes WHERE id = $1', [id]);
  return { id: existing.id };
}

async function listAttributeValues(attributeId) {
  const existing = await query(
    'SELECT id FROM "Admin".attributes WHERE id = $1 LIMIT 1',
    [attributeId]
  );
  if (existing.rows.length === 0) {
    throw new AuthError('Attribute not found.', 404);
  }

  const result = await query(
    `SELECT id, attribute_id, value_label, value_code, sort_order, is_active, created_at, updated_at
     FROM "Admin".attribute_values
     WHERE attribute_id = $1
     ORDER BY sort_order ASC, id ASC`,
    [attributeId]
  );
  return result.rows.map(formatValueRow);
}

async function addAttributeValue(
  attributeId,
  { value_label, value_code, sort_order = 0, is_active = true }
) {
  const existing = await query(
    'SELECT id FROM "Admin".attributes WHERE id = $1 LIMIT 1',
    [attributeId]
  );
  if (existing.rows.length === 0) {
    throw new AuthError('Attribute not found.', 404);
  }

  const cleanLabel = typeof value_label === 'string' ? value_label.trim() : '';
  const cleanCode =
    typeof value_code === 'string' && value_code.trim()
      ? value_code.trim().toUpperCase().replace(/\s+/g, '_')
      : cleanLabel.toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_|_$/g, '');

  if (!cleanLabel || cleanLabel.length > 100) {
    throw new AuthError('Value label is required (max 100 chars).', 400);
  }
  if (!cleanCode || cleanCode.length > 50) {
    throw new AuthError('Value code is required (max 50 chars).', 400);
  }

  const duplicate = await query(
    `SELECT id FROM "Admin".attribute_values
     WHERE attribute_id = $1 AND (LOWER(value_label) = LOWER($2) OR UPPER(value_code) = UPPER($3))
     LIMIT 1`,
    [attributeId, cleanLabel, cleanCode]
  );
  if (duplicate.rows.length > 0) {
    throw new AuthError(`Value "${cleanLabel}" already exists for this attribute.`, 409);
  }

  const result = await query(
    `INSERT INTO "Admin".attribute_values
      (attribute_id, value_label, value_code, sort_order, is_active, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, NOW(), NOW())
     RETURNING id, attribute_id, value_label, value_code, sort_order, is_active, created_at, updated_at`,
    [attributeId, cleanLabel, cleanCode, Number(sort_order) || 0, Boolean(is_active)]
  );

  return formatValueRow(result.rows[0]);
}

async function toggleAttributeValueStatus(attributeId, valueId, isActive) {
  const result = await query(
    `UPDATE "Admin".attribute_values
     SET is_active = $1, updated_at = NOW()
     WHERE id = $2 AND attribute_id = $3
     RETURNING id, attribute_id, value_label, value_code, sort_order, is_active, created_at, updated_at`,
    [Boolean(isActive), valueId, attributeId]
  );
  if (result.rows.length === 0) {
    throw new AuthError('Attribute value not found.', 404);
  }
  return formatValueRow(result.rows[0]);
}

async function deleteAttributeValue(attributeId, valueId) {
  const result = await query(
    'DELETE FROM "Admin".attribute_values WHERE id = $1 AND attribute_id = $2 RETURNING id',
    [valueId, attributeId]
  );
  if (result.rows.length === 0) {
    throw new AuthError('Attribute value not found.', 404);
  }
  return { id: Number(result.rows[0].id) };
}

module.exports = {
  generateNextCode,
  listAttributeTypes,
  listAttributes,
  getAttributeById,
  createAttribute,
  updateAttribute,
  deleteAttribute,
  listAttributeValues,
  addAttributeValue,
  toggleAttributeValueStatus,
  deleteAttributeValue,
};
