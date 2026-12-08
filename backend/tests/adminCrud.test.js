const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');

process.env.DATABASE_URL = 'postgresql://test:test@localhost:5432/vetrivel_tiles_db';
process.env.JWT_SECRET = 'test_jwt_secret_at_least_32_characters_long';
process.env.FRONTEND_ORIGIN = 'http://localhost:4200';

const db = require('../config/db');
const { app } = require('../server');

describe('Admin Roles & Users APIs', () => {
  let server;
  let baseUrl;
  let originalQuery;
  let mockQueryHandler;
  let adminToken;
  let staffToken;

  before(async () => {
    adminToken = jwt.sign(
      { sub: '1', email: 'admin@vetriveltiles.com', role: 'admin' },
      process.env.JWT_SECRET,
      { expiresIn: '1h' }
    );
    staffToken = jwt.sign(
      { sub: '2', email: 'staff@vetriveltiles.com', role: 'staff' },
      process.env.JWT_SECRET,
      { expiresIn: '1h' }
    );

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

  it('requires admin JWT for /api/roles and /api/users', async () => {
    const noTokenRes = await fetch(`${baseUrl}/api/roles`);
    assert.equal(noTokenRes.status, 401);

    const staffRes = await fetch(`${baseUrl}/api/users`, {
      headers: { Authorization: `Bearer ${staffToken}` },
    });
    assert.equal(staffRes.status, 403);
  });

  it('lists and creates roles', async () => {
    mockQueryHandler = async (sql, params) => {
      if (sql.includes('SELECT id FROM "Admin".roles')) {
        return { rows: [] };
      }
      if (sql.includes('INSERT INTO "Admin".roles')) {
        return {
          rows: [
            {
              id: '4',
              name: params[0],
              display_name: params[1],
              description: params[2],
              is_active: params[3],
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
            },
          ],
        };
      }
      return {
        rows: [
          {
            id: '1',
            name: 'admin',
            display_name: 'Administrator',
            description: 'Full access',
            is_active: true,
          },
        ],
      };
    };

    const listRes = await fetch(`${baseUrl}/api/roles`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const listBody = await listRes.json();
    assert.equal(listRes.status, 200);
    assert.equal(listBody.data.length, 1);

    const createRes = await fetch(`${baseUrl}/api/roles`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        name: 'accountant',
        display_name: 'Accountant',
        description: 'Handles GST & billing',
        is_active: true,
      }),
    });
    const createBody = await createRes.json();
    assert.equal(createRes.status, 201);
    assert.equal(createBody.data.name, 'accountant');
  });

  it('prevents self-deletion of logged-in admin user and never returns password hashes', async () => {
    mockQueryHandler = async (sql) => {
      if (sql.includes('WHERE id = $1')) {
        return {
          rows: [
            {
              id: '1',
              name: 'Admin',
              email: 'admin@vetriveltiles.com',
              role: 'admin',
              is_active: true,
            },
          ],
        };
      }
      return {
        rows: [
          {
            id: '1',
            name: 'Admin',
            email: 'admin@vetriveltiles.com',
            role: 'admin',
            is_active: true,
          },
        ],
      };
    };

    const listRes = await fetch(`${baseUrl}/api/users`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const listBody = await listRes.json();
    assert.equal(listRes.status, 200);
    assert.equal('password' in listBody.data[0], false);

    const delRes = await fetch(`${baseUrl}/api/users/1`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const delBody = await delRes.json();
    assert.equal(delRes.status, 400);
    assert.match(delBody.message, /cannot delete your own/i);
  });
});
