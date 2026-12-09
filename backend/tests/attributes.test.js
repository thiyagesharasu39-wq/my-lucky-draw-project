const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');

process.env.DATABASE_URL = 'postgresql://test:test@localhost:5432/vetrivel_tiles_db';
process.env.JWT_SECRET = 'test_jwt_secret_at_least_32_characters_long';
process.env.FRONTEND_ORIGIN = 'http://localhost:4200';

const db = require('../config/db');
const { app } = require('../server');

describe('Tile Attributes API', () => {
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

  it('requires authentication for /api/attributes', async () => {
    const res = await fetch(`${baseUrl}/api/attributes`);
    assert.equal(res.status, 401);
  });

  it('lists attributes and distinct types from Admin.attributes', async () => {
    mockQueryHandler = async (sql) => {
      if (sql.includes('SELECT DISTINCT attribute_type')) {
        return { rows: [{ attribute_type: 'Material' }, { attribute_type: 'Finish' }] };
      }
      return {
        rows: [
          {
            id: 1,
            attribute_code: 'ATTR-001',
            attribute_name: 'Material',
            attribute_type: 'Material',
            description: 'Tile body material',
            is_active: true,
            values_count: 3,
          },
        ],
      };
    };

    const listRes = await fetch(`${baseUrl}/api/attributes`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const listBody = await listRes.json();
    assert.equal(listRes.status, 200);
    assert.equal(listBody.data.length, 1);
    assert.equal(listBody.data[0].attribute_code, 'ATTR-001');

    const typesRes = await fetch(`${baseUrl}/api/attributes/types`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const typesBody = await typesRes.json();
    assert.equal(typesRes.status, 200);
    assert.deepEqual(typesBody.data, ['Material', 'Finish']);
  });

  it('validates required fields and rejects duplicate attribute codes', async () => {
    const badRes = await fetch(`${baseUrl}/api/attributes`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ attribute_code: 'ATTR-010', attribute_name: '' }),
    });
    assert.equal(badRes.status, 400);

    mockQueryHandler = async (sql) => {
      if (sql.includes('UPPER(attribute_code)')) {
        return { rows: [{ id: 1 }] };
      }
      return { rows: [] };
    };

    const dupRes = await fetch(`${baseUrl}/api/attributes`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        attribute_code: 'ATTR-001',
        attribute_name: 'Material',
        attribute_type: 'Material',
      }),
    });
    assert.equal(dupRes.status, 409);
  });

  it('creates an attribute and adds a value under Admin.attribute_values', async () => {
    mockQueryHandler = async (sql, params) => {
      if (sql.includes('INSERT INTO "Admin".attributes')) {
        return {
          rows: [
            {
              id: 7,
              attribute_code: params[0],
              attribute_name: params[1],
              attribute_type: params[2],
              description: params[3],
              is_active: params[4],
            },
          ],
        };
      }
      if (sql.includes('SELECT id FROM "Admin".attributes WHERE id = $1')) {
        return { rows: [{ id: 7 }] };
      }
      if (sql.includes('INSERT INTO "Admin".attribute_values')) {
        return {
          rows: [
            {
              id: 21,
              attribute_id: params[0],
              value_label: params[1],
              value_code: params[2],
              sort_order: params[3],
              is_active: params[4],
            },
          ],
        };
      }
      return { rows: [] };
    };

    const createRes = await fetch(`${baseUrl}/api/attributes`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        attribute_code: 'ATTR-007',
        attribute_name: 'Water Absorption',
        attribute_type: 'Usage',
        description: 'Porosity grade',
        is_active: true,
      }),
    });
    const createBody = await createRes.json();
    assert.equal(createRes.status, 201);
    assert.equal(createBody.data.id, 7);

    const valRes = await fetch(`${baseUrl}/api/attributes/7/values`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ value_label: 'Low (< 0.5%)' }),
    });
    const valBody = await valRes.json();
    assert.equal(valRes.status, 201);
    assert.equal(valBody.data.value_label, 'Low (< 0.5%)');
  });
});
