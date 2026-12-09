const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');

process.env.DATABASE_URL = 'postgresql://test:test@localhost:5432/vetrivel_tiles_db';
process.env.JWT_SECRET = 'test_jwt_secret_at_least_32_characters_long';
process.env.FRONTEND_ORIGIN = 'http://localhost:4200';

const db = require('../config/db');
const { app } = require('../server');

describe('Tile Sizes API', () => {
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

  it('requires authentication for /api/tile-sizes', async () => {
    const res = await fetch(`${baseUrl}/api/tile-sizes`);
    assert.equal(res.status, 401);
  });

  it('rejects non-positive dimensions and invalid units', async () => {
    const badLengthRes = await fetch(`${baseUrl}/api/tile-sizes`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        size_code: 'SIZE-001',
        size_name: '600 x 600 mm',
        length: 0,
        width: 600,
        measurement_unit: 'MM',
      }),
    });
    assert.equal(badLengthRes.status, 400);

    const badUnitRes = await fetch(`${baseUrl}/api/tile-sizes`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        size_code: 'SIZE-001',
        size_name: '600 x 600 mm',
        length: 600,
        width: 600,
        measurement_unit: 'INCH',
      }),
    });
    assert.equal(badUnitRes.status, 400);
  });

  it('rejects duplicate size_code and creates valid tile size', async () => {
    mockQueryHandler = async (sql) => {
      if (sql.includes('UPPER(size_code)')) {
        return { rows: [{ id: 1 }] };
      }
      return { rows: [] };
    };

    const dupRes = await fetch(`${baseUrl}/api/tile-sizes`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        size_code: 'SIZE-001',
        size_name: '600 x 600 mm',
        length: 600,
        width: 600,
        measurement_unit: 'MM',
      }),
    });
    assert.equal(dupRes.status, 409);

    mockQueryHandler = async (sql, params) => {
      if (sql.includes('INSERT INTO "Admin".tile_sizes')) {
        return {
          rows: [
            {
              id: 2,
              size_code: params[0],
              size_name: params[1],
              length: params[2],
              width: params[3],
              measurement_unit: params[4],
              description: params[5],
              is_active: params[6],
            },
          ],
        };
      }
      return { rows: [] };
    };

    const createRes = await fetch(`${baseUrl}/api/tile-sizes`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        size_code: 'SIZE-002',
        size_name: '60 x 120 cm',
        length: 60,
        width: 120,
        measurement_unit: 'CM',
        description: 'Large format slab',
        is_active: true,
      }),
    });
    const body = await createRes.json();
    assert.equal(createRes.status, 201);
    assert.equal(body.data.length, 60);
    assert.equal(body.data.width, 120);
    assert.equal(body.data.measurement_unit, 'CM');
  });
});
