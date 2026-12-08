const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { query } = require('../config/db');

const BCRYPT_SALT_ROUNDS = 12;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

class AuthError extends Error {
  /**
   * @param {string} message
   * @param {number} statusCode
   */
  constructor(message, statusCode = 401) {
    super(message);
    this.name = 'AuthError';
    this.statusCode = statusCode;
  }
}

function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error(
      'JWT_SECRET environment variable must be set and at least 16 characters long.'
    );
  }
  return secret;
}

function normalizeUserId(rawId) {
  const numericId = Number(rawId);
  return Number.isSafeInteger(numericId) ? numericId : rawId;
}

function sanitizeUser(row) {
  return {
    id: normalizeUserId(row.id),
    name: row.name,
    email: row.email,
    role: row.role,
  };
}

/**
 * Fetches a user record by email from "Admin".users (includes password hash for auth verification only).
 * @param {string} email
 */
async function findUserByEmail(email) {
  const sql = `
    SELECT id, name, email, password, role, is_active
    FROM "Admin".users
    WHERE LOWER(email) = LOWER($1)
    LIMIT 1
  `;
  const result = await query(sql, [email]);
  return result.rows[0] || null;
}

/**
 * Fetches public user details by id from "Admin".users (never returns password).
 * @param {string|number} id
 */
async function findPublicUserById(id) {
  const sql = `
    SELECT id, name, email, role, is_active
    FROM "Admin".users
    WHERE id = $1
    LIMIT 1
  `;
  const result = await query(sql, [id]);
  const row = result.rows[0];
  if (!row) {
    return null;
  }
  return {
    ...sanitizeUser(row),
    is_active: row.is_active,
  };
}

/**
 * Authenticates a user against "Admin".users and issues a signed JWT.
 * @param {string} email
 * @param {string} password
 */
async function authenticateUser(email, password) {
  const normalizedEmail = email.trim().toLowerCase();
  const user = await findUserByEmail(normalizedEmail);

  if (!user) {
    throw new AuthError('Invalid email or password.', 401);
  }

  if (!user.is_active) {
    throw new AuthError(
      'Your account is inactive. Please contact your administrator.',
      403
    );
  }

  const isPasswordValid = await bcrypt.compare(password, user.password);
  if (!isPasswordValid) {
    throw new AuthError('Invalid email or password.', 401);
  }

  const jwtSecret = getJwtSecret();
  const expiresIn = process.env.JWT_EXPIRES_IN || '8h';

  const publicUser = sanitizeUser(user);
  const token = jwt.sign(
    {
      sub: String(publicUser.id),
      email: publicUser.email,
      role: publicUser.role,
    },
    jwtSecret,
    { expiresIn }
  );

  return {
    token,
    user: publicUser,
  };
}

/**
 * Inserts a new admin user into "Admin".users with a bcrypt-hashed password.
 * @param {{ name: string, email: string, password: string, role?: string }} input
 */
async function createAdminUser({ name, email, password, role = 'admin' }) {
  const cleanName = typeof name === 'string' ? name.trim() : '';
  const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  const cleanRole = typeof role === 'string' && role.trim() ? role.trim() : 'admin';

  if (!cleanName || cleanName.length > 100) {
    throw new AuthError('Name is required and must be at most 100 characters.', 400);
  }
  if (!cleanEmail || cleanEmail.length > 150 || !EMAIL_REGEX.test(cleanEmail)) {
    throw new AuthError('Valid email is required (max 150 characters).', 400);
  }
  if (typeof password !== 'string' || password.length < 8) {
    throw new AuthError('Password must be at least 8 characters long.', 400);
  }

  const existing = await findUserByEmail(cleanEmail);
  if (existing) {
    throw new AuthError(`A user with email "${cleanEmail}" already exists.`, 409);
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);
  const insertSql = `
    INSERT INTO "Admin".users (name, email, password, role, is_active, created_at, updated_at)
    VALUES ($1, $2, $3, $4, TRUE, NOW(), NOW())
    RETURNING id, name, email, role, is_active, created_at
  `;
  const result = await query(insertSql, [
    cleanName,
    cleanEmail,
    passwordHash,
    cleanRole,
  ]);

  const created = result.rows[0];
  return {
    ...sanitizeUser(created),
    is_active: created.is_active,
    created_at: created.created_at,
  };
}

module.exports = {
  AuthError,
  authenticateUser,
  createAdminUser,
  findPublicUserById,
};
