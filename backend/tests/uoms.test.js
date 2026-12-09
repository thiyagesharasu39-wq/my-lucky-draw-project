const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');

process.env.DATABASE_URL = 'postgresql://test:test@localhost:5432/vetrivel_tiles_db';
process.env.JWT_SECRET = 'test_jwt_secret_at_least_32_characters_long';
process.env.FRONTEND_ORIGIN = 'http://localhost:4200';

const db = require('../config/db');
const { app } = require('../server');

describe('UOM Management API', () => {
  let server;
  let baseUrl;
  let originalQuery;
  let mockQueryHandler;
  let token;

  before(async () => {
    token = jwt.sign(
      { sub: '1', email: 'admin@vetriveltiles.com', role: 'admin' },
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

  it('requires authentication for /api/uoms', async () => {
    const res = await fetch(`${baseUrl}/api/uoms`);
    assert.equal(res.status, 401);
  });

  it('validates required unit_name and unit_symbol and rejects duplicate unit_code', async () => {
    const badRes = await fetch(`${baseUrl}/api/uoms`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        unit_code: 'UOM-001',
        unit_name: 'Square Feet',
        unit_symbol: '',
      }),
    });
    assert.equal(badRes.status, 400);

    mockQueryHandler = async (sql) => {
      if (sql.includes('UPPER(unit_code)')) {
        return { rows: [{ id: 1 }] };
      }
      return { rows: [] };
    };

    const dupRes = await fetch(`${baseUrl}/api/uoms`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        unit_code: 'UOM-001',
        unit_name: 'Square Feet',
        unit_symbol: 'sqft',
      }),
    });
    assert.equal(dupRes.status, 409);
  });

  it('creates and lists UOM records', async () => {
    mockQueryHandler = async (sql, params) => {
      if (sql.includes('UPPER(unit_code)')) {
        return { rows: [] };
      }
      if (sql.includes('INSERT INTO "Admin".units_of_measurement')) {
        return {
          rows: [
            {
              id: 1,
              unit_code: params[0],
              unit_name: params[1],
              unit_symbol: params[2],
              description: params[3],
              is_active: params[4],
            },
          ],
        };
      }
      return {
        rows: [
          {
            id: 1,
            unit_code: 'UOM-001',
            unit_name: 'Square Feet',
            unit_symbol: 'sqft',
            description: 'Tile area coverage unit',
            is_active: true,
          },
        ],
      };
    };

    const createRes = await fetch(`${baseUrl}/api/uoms`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        unit_code: 'UOM-001',
        unit_name: 'Square Feet',
        unit_symbol: 'sqft',
        description: 'Tile area coverage unit',
        is_active: true,
      }),
    });
    const createBody = await createRes.json();
    assert.equal(createRes.status, 201);
    assert.equal(createBody.data.unit_symbol, 'sqft');

    const listRes = await fetch(`${baseUrl}/api/uoms`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const listBody = await listRes.json();
    assert.equal(listRes.status, 200);
    assert.equal(listBody.data.length, 1);
  });
});
