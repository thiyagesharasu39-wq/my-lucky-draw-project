const { query } = require('../config/db');
const { AuthError } = require('./authService');

function normalizeId(rawId) {
  const num = Number(rawId);
  return Number.isSafeInteger(num) ? num : rawId;
}

function formatRoleRow(row) {
  return {
    id: normalizeId(row.id),
    name: row.name,
    display_name: row.display_name,
    description: row.description ?? '',
    is_active: Boolean(row.is_active),
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

async function listRoles() {
  const result = await query(
    `SELECT id, name, display_name, description, is_active, created_at, updated_at
     FROM "Admin".roles
     ORDER BY id ASC`
  );
  return result.rows.map(formatRoleRow);
}

async function getRoleById(id) {
  const result = await query(
    `SELECT id, name, display_name, description, is_active, created_at, updated_at
     FROM "Admin".roles
     WHERE id = $1
     LIMIT 1`,
    [id]
  );
  return result.rows[0] ? formatRoleRow(result.rows[0]) : null;
}

async function createRole({ name, display_name, description = '', is_active = true }) {
  const cleanName = typeof name === 'string' ? name.trim().toLowerCase() : '';
  const cleanDisplayName =
    typeof display_name === 'string' ? display_name.trim() : '';
  const cleanDescription =
    typeof description === 'string' ? description.trim() : '';

  if (!cleanName || cleanName.length > 50 || !/^[a-z0-9_-]+$/.test(cleanName)) {
    throw new AuthError(
      'Role code is required (lowercase letters, numbers, hyphens, underscores; max 50 chars).',
      400
    );
  }
  if (!cleanDisplayName || cleanDisplayName.length > 100) {
    throw new AuthError('Display name is required (max 100 characters).', 400);
  }

  const existing = await query(
    'SELECT id FROM "Admin".roles WHERE LOWER(name) = LOWER($1) LIMIT 1',
    [cleanName]
  );
  if (existing.rows.length > 0) {
    throw new AuthError(`Role "${cleanName}" already exists.`, 409);
  }

  const result = await query(
    `INSERT INTO "Admin".roles (name, display_name, description, is_active, created_at, updated_at)
     VALUES ($1, $2, $3, $4, NOW(), NOW())
     RETURNING id, name, display_name, description, is_active, created_at, updated_at`,
    [cleanName, cleanDisplayName, cleanDescription.slice(0, 255), Boolean(is_active)]
  );

  return formatRoleRow(result.rows[0]);
}

async function updateRole(id, { name, display_name, description = '', is_active = true }) {
  const existingRole = await getRoleById(id);
  if (!existingRole) {
    throw new AuthError('Role not found.', 404);
  }

  const cleanName = typeof name === 'string' ? name.trim().toLowerCase() : '';
  const cleanDisplayName =
    typeof display_name === 'string' ? display_name.trim() : '';
  const cleanDescription =
    typeof description === 'string' ? description.trim() : '';

  if (!cleanName || cleanName.length > 50 || !/^[a-z0-9_-]+$/.test(cleanName)) {
    throw new AuthError(
      'Role code is required (lowercase letters, numbers, hyphens, underscores; max 50 chars).',
      400
    );
  }
  if (!cleanDisplayName || cleanDisplayName.length > 100) {
    throw new AuthError('Display name is required (max 100 characters).', 400);
  }
  if (existingRole.name === 'admin' && cleanName !== 'admin') {
    throw new AuthError('The core "admin" role code cannot be renamed.', 400);
  }

  const duplicate = await query(
    'SELECT id FROM "Admin".roles WHERE LOWER(name) = LOWER($1) AND id <> $2 LIMIT 1',
    [cleanName, id]
  );
  if (duplicate.rows.length > 0) {
    throw new AuthError(`Role "${cleanName}" already exists.`, 409);
  }

  const result = await query(
    `UPDATE "Admin".roles
     SET name = $1,
         display_name = $2,
         description = $3,
         is_active = $4,
         updated_at = NOW()
     WHERE id = $5
     RETURNING id, name, display_name, description, is_active, created_at, updated_at`,
    [cleanName, cleanDisplayName, cleanDescription.slice(0, 255), Boolean(is_active), id]
  );

  return formatRoleRow(result.rows[0]);
}

async function deleteRole(id) {
  const existingRole = await getRoleById(id);
  if (!existingRole) {
    throw new AuthError('Role not found.', 404);
  }
  if (existingRole.name === 'admin') {
    throw new AuthError('The core "admin" role cannot be deleted.', 400);
  }

  const assignedUsers = await query(
    'SELECT COUNT(*)::int AS cnt FROM "Admin".users WHERE LOWER(role) = LOWER($1)',
    [existingRole.name]
  );
  if (assignedUsers.rows[0]?.cnt > 0) {
    throw new AuthError(
      `Cannot delete role "${existingRole.display_name}" while users are assigned to it.`,
      409
    );
  }

  await query('DELETE FROM "Admin".roles WHERE id = $1', [id]);
  return { id: existingRole.id };
}

module.exports = {
  listRoles,
  getRoleById,
  createRole,
  updateRole,
  deleteRole,
};
