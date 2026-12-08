const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcrypt');

process.env.DATABASE_URL = 'postgresql://test:test@localhost:5432/vetrivel_tiles_db';
process.env.JWT_SECRET = 'test_jwt_secret_at_least_32_characters_long';
process.env.FRONTEND_ORIGIN = 'http://localhost:4200';

const db = require('../config/db');
const { app } = require('../server');
const { createAdminUser } = require('../services/authService');

describe('Auth API & Service', () => {
  let server;
  let baseUrl;
  let originalQuery;
  let mockQueryHandler;
  let sampleHash;

  before(async () => {
    sampleHash = await bcrypt.hash('SecretPass123!', 10);
    originalQuery = db.pool.query.bind(db.pool);
    db.pool.query = (...args) => mockQueryHandler(...args);

    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const addr = server.address();
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  after(async () => {
    db.pool.query = originalQuery;
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  beforeEach(() => {
    mockQueryHandler = async () => ({ rows: [] });
  });

  it('returns 400 when email or password is missing or invalid', async () => {
    const res = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'not-an-email', password: '' }),
    });
    const body = await res.json();
    assert.equal(res.status, 400);
    assert.equal(body.success, false);
  });

  it('returns 401 when user does not exist', async () => {
    mockQueryHandler = async (sql, params) => {
      assert.match(sql, /"Admin"\.users/);
      assert.equal(params[0], 'missing@vetriveltiles.com');
      return { rows: [] };
    };

    const res = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'missing@vetriveltiles.com',
        password: 'SecretPass123!',
      }),
    });
    const body = await res.json();
    assert.equal(res.status, 401);
    assert.equal(body.success, false);
  });

  it('returns 403 when user is inactive', async () => {
    mockQueryHandler = async () => ({
      rows: [
        {
          id: '2',
          name: 'Disabled Admin',
          email: 'disabled@vetriveltiles.com',
          password: sampleHash,
          role: 'admin',
          is_active: false,
        },
      ],
    });

    const res = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'disabled@vetriveltiles.com',
        password: 'SecretPass123!',
      }),
    });
    const body = await res.json();
    assert.equal(res.status, 403);
    assert.equal(body.success, false);
  });

  it('returns 401 when password does not match', async () => {
    mockQueryHandler = async () => ({
      rows: [
        {
          id: '1',
          name: 'Admin',
          email: 'admin@vetriveltiles.com',
          password: sampleHash,
          role: 'admin',
          is_active: true,
        },
      ],
    });

    const res = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'admin@vetriveltiles.com',
        password: 'WrongPassword!',
      }),
    });
    const body = await res.json();
    assert.equal(res.status, 401);
    assert.equal(body.success, false);
  });

  it('returns 200 with JWT token and user without password on valid login, and authorizes GET /api/auth/me', async () => {
    mockQueryHandler = async () => ({
      rows: [
        {
          id: '1',
          name: 'Admin',
          email: 'admin@vetriveltiles.com',
          password: sampleHash,
          role: 'admin',
          is_active: true,
        },
      ],
    });

    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'Admin@vetriveltiles.com',
        password: 'SecretPass123!',
      }),
    });
    const loginBody = await loginRes.json();

    assert.equal(loginRes.status, 200);
    assert.equal(loginBody.success, true);
    assert.equal(loginBody.message, 'Login successful');
    assert.ok(typeof loginBody.token === 'string' && loginBody.token.length > 20);
    assert.deepEqual(loginBody.user, {
      id: 1,
      name: 'Admin',
      email: 'admin@vetriveltiles.com',
      role: 'admin',
    });
    assert.equal('password' in loginBody.user, false);

    // Unauthenticated /me fails with 401
    const unauthRes = await fetch(`${baseUrl}/api/auth/me`);
    assert.equal(unauthRes.status, 401);

    // Authenticated /me succeeds with 200
    const meRes = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${loginBody.token}` },
    });
    const meBody = await meRes.json();
    assert.equal(meRes.status, 200);
    assert.equal(meBody.success, true);
    assert.equal(meBody.user.email, 'admin@vetriveltiles.com');
  });

  it('prevents duplicate email registration and hashes password when creating an admin user', async () => {
    mockQueryHandler = async (sql) => {
      if (sql.includes('SELECT id, name')) {
        return { rows: [{ id: '1' }] };
      }
      return { rows: [] };
    };

    await assert.rejects(
      () =>
        createAdminUser({
          name: 'Admin',
          email: 'admin@vetriveltiles.com',
          password: 'SecretPass123!',
        }),
      /already exists/
    );

    let capturedParams = null;
    mockQueryHandler = async (sql, params) => {
      if (sql.includes('SELECT id, name')) {
        return { rows: [] };
      }
      capturedParams = params;
      return {
        rows: [
          {
            id: '5',
            name: params[0],
            email: params[1],
            role: params[3],
            is_active: true,
            created_at: new Date().toISOString(),
          },
        ],
      };
    };

    const created = await createAdminUser({
      name: 'Showroom Admin',
      email: 'Owner@vetriveltiles.com',
      password: 'SecretPass123!',
    });

    assert.equal(created.id, 5);
    assert.equal(created.email, 'owner@vetriveltiles.com');
    assert.notEqual(capturedParams[2], 'SecretPass123!');
    assert.ok(await bcrypt.compare('SecretPass123!', capturedParams[2]));
  });
});
