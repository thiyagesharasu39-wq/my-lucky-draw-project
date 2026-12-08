const bcrypt = require('bcrypt');
const { query } = require('../config/db');
const { AuthError } = require('./authService');

const BCRYPT_SALT_ROUNDS = 12;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function normalizeId(rawId) {
  const num = Number(rawId);
  return Number.isSafeInteger(num) ? num : rawId;
}

function formatUserRow(row) {
  return {
    id: normalizeId(row.id),
    name: row.name,
    email: row.email,
    role: row.role,
    is_active: Boolean(row.is_active),
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

async function listUsers() {
  const result = await query(
    `SELECT id, name, email, role, is_active, created_at, updated_at
     FROM "Admin".users
     ORDER BY id ASC`
  );
  return result.rows.map(formatUserRow);
}

async function getUserById(id) {
  const result = await query(
    `SELECT id, name, email, role, is_active, created_at, updated_at
     FROM "Admin".users
     WHERE id = $1
     LIMIT 1`,
    [id]
  );
  return result.rows[0] ? formatUserRow(result.rows[0]) : null;
}

async function createUser({
  name,
  email,
  password,
  role = 'admin',
  is_active = true,
}) {
  const cleanName = typeof name === 'string' ? name.trim() : '';
  const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  const cleanRole = typeof role === 'string' && role.trim() ? role.trim().toLowerCase() : 'admin';

  if (!cleanName || cleanName.length > 100) {
    throw new AuthError('Name is required (max 100 characters).', 400);
  }
  if (!cleanEmail || cleanEmail.length > 150 || !EMAIL_REGEX.test(cleanEmail)) {
    throw new AuthError('Please provide a valid email address.', 400);
  }
  if (typeof password !== 'string' || password.length < 8) {
    throw new AuthError('Password must be at least 8 characters long.', 400);
  }
  if (cleanRole.length > 20) {
    throw new AuthError('Role code must be at most 20 characters.', 400);
  }

  const existing = await query(
    'SELECT id FROM "Admin".users WHERE LOWER(email) = LOWER($1) LIMIT 1',
    [cleanEmail]
  );
  if (existing.rows.length > 0) {
    throw new AuthError(`A user with email "${cleanEmail}" already exists.`, 409);
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);
  const result = await query(
    `INSERT INTO "Admin".users (name, email, password, role, is_active, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, NOW(), NOW())
     RETURNING id, name, email, role, is_active, created_at, updated_at`,
    [cleanName, cleanEmail, passwordHash, cleanRole, Boolean(is_active)]
  );

  return formatUserRow(result.rows[0]);
}

async function updateUser(
  id,
  { name, email, password, role = 'admin', is_active = true }
) {
  const existingUser = await getUserById(id);
  if (!existingUser) {
    throw new AuthError('User not found.', 404);
  }

  const cleanName = typeof name === 'string' ? name.trim() : '';
  const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  const cleanRole = typeof role === 'string' && role.trim() ? role.trim().toLowerCase() : 'admin';

  if (!cleanName || cleanName.length > 100) {
    throw new AuthError('Name is required (max 100 characters).', 400);
  }
  if (!cleanEmail || cleanEmail.length > 150 || !EMAIL_REGEX.test(cleanEmail)) {
    throw new AuthError('Please provide a valid email address.', 400);
  }
  if (cleanRole.length > 20) {
    throw new AuthError('Role code must be at most 20 characters.', 400);
  }

  const duplicate = await query(
    'SELECT id FROM "Admin".users WHERE LOWER(email) = LOWER($1) AND id <> $2 LIMIT 1',
    [cleanEmail, id]
  );
  if (duplicate.rows.length > 0) {
    throw new AuthError(`A user with email "${cleanEmail}" already exists.`, 409);
  }

  let result;
  if (typeof password === 'string' && password.length > 0) {
    if (password.length < 8) {
      throw new AuthError('New password must be at least 8 characters long.', 400);
    }
    const passwordHash = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);
    result = await query(
      `UPDATE "Admin".users
       SET name = $1,
           email = $2,
           password = $3,
           role = $4,
           is_active = $5,
           updated_at = NOW()
       WHERE id = $6
       RETURNING id, name, email, role, is_active, created_at, updated_at`,
      [cleanName, cleanEmail, passwordHash, cleanRole, Boolean(is_active), id]
    );
  } else {
    result = await query(
      `UPDATE "Admin".users
       SET name = $1,
           email = $2,
           role = $3,
           is_active = $4,
           updated_at = NOW()
       WHERE id = $5
       RETURNING id, name, email, role, is_active, created_at, updated_at`,
      [cleanName, cleanEmail, cleanRole, Boolean(is_active), id]
    );
  }

  return formatUserRow(result.rows[0]);
}

async function deleteUser(id, currentActorId) {
  const existingUser = await getUserById(id);
  if (!existingUser) {
    throw new AuthError('User not found.', 404);
  }
  if (String(existingUser.id) === String(currentActorId)) {
    throw new AuthError('You cannot delete your own active admin account.', 400);
  }

  await query('DELETE FROM "Admin".users WHERE id = $1', [id]);
  return { id: existingUser.id };
}

module.exports = {
  listUsers,
  getUserById,
  createUser,
  updateUser,
  deleteUser,
};
