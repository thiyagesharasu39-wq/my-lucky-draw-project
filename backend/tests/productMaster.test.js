const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');

process.env.DATABASE_URL = 'postgresql://test:test@localhost:5432/vetrivel_tiles_db';
process.env.JWT_SECRET = 'test_jwt_secret_at_least_32_characters_long';
process.env.FRONTEND_ORIGIN = 'http://localhost:4200';

const db = require('../config/db');
const { app } = require('../server');

describe('Product Master API', () => {
  let server;
  let baseUrl;
  let originalQuery;
  let originalConnect;
  let mockQueryHandler;
  let token;

  before(async () => {
    token = jwt.sign(
      { sub: '1', email: 'admin@vetriveltiles.com', role: 'admin' },
      process.env.JWT_SECRET,
      { expiresIn: '1h' }
    );

    originalQuery = db.pool.query.bind(db.pool);
    originalConnect = db.pool.connect.bind(db.pool);

    db.pool.query = (...args) => mockQueryHandler(...args);
    db.pool.connect = async () => ({
      query: (...args) => mockQueryHandler(...args),
      release: () => {},
    });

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
    db.pool.connect = originalConnect;
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  beforeEach(() => {
    mockQueryHandler = async () => ({ rows: [] });
  });

  it('validates negative purchase or selling prices', async () => {
    const res = await fetch(`${baseUrl}/api/products`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        product_code: 'VT-1099',
        product_name: 'Ivory Gloss',
        category_id: 1,
        purchase_price: -50,
        selling_price: 120,
      }),
    });
    const body = await res.json();
    assert.equal(res.status, 400);
    assert.match(body.message, /Purchase price/i);
  });

  it('creates a product with brand, UOM, pricing, attributes, sizes, and textures', async () => {
    const executedSql = [];
    mockQueryHandler = async (sql, params) => {
      executedSql.push(sql);
      if (sql.includes('FROM "Admin".brands WHERE id = $1')) {
        return { rows: [{ brand_name: 'Vetrivel' }] };
      }
      if (sql.includes('INSERT INTO "Admin".products')) {
        return { rows: [{ id: 15 }] };
      }
      if (sql.includes('FROM "Admin".products p') && sql.includes('WHERE p.id = $1')) {
        return {
          rows: [
            {
              id: 15,
              product_code: 'VT-1015',
              product_name: 'Statuario Porcelain',
              category_id: 1,
              category_name: 'Floor Tiles',
              brand_id: 1,
              brand: 'Vetrivel',
              uom_id: 1,
              uom_name: 'Box',
              uom_symbol: 'box',
              tiles_type: 'VITRIFIED TILES',
              description: 'Full body slab',
              purchase_price: '850.00',
              selling_price: '1250.00',
              image_url: '',
              status: 'Active',
            },
          ],
        };
      }
      if (sql.includes('FROM "Admin".product_attribute_values')) {
        return { rows: [{ attribute_id: 1, attribute_value_id: 2 }] };
      }
      if (sql.includes('FROM "Admin".product_sizes')) {
        return { rows: [{ size_id: 1 }, { size_id: 2 }] };
      }
      if (sql.includes('FROM "Admin".product_textures')) {
        return { rows: [{ texture_id: 3 }] };
      }
      return { rows: [] };
    };

    const res = await fetch(`${baseUrl}/api/products`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        product_code: 'VT-1015',
        product_name: 'Statuario Porcelain',
        category_id: 1,
        brand_id: 1,
        uom_id: 1,
        purchase_price: 850,
        selling_price: 1250,
        status: 'Active',
        attribute_values: [{ attribute_id: 1, attribute_value_id: 2 }],
        size_ids: [1, 2],
        texture_ids: [3],
      }),
    });

    const body = await res.json();
    assert.equal(res.status, 201);
    assert.equal(body.data.id, 15);
    assert.equal(body.data.selling_price, 1250);
    assert.deepEqual(body.data.size_ids, [1, 2]);
    assert.deepEqual(body.data.texture_ids, [3]);
    assert.ok(
      executedSql.some((s) => s.includes('INSERT INTO "Admin".product_attribute_values'))
    );
    assert.ok(
      executedSql.some((s) => s.includes('INSERT INTO "Admin".product_sizes'))
    );
    assert.ok(
      executedSql.some((s) => s.includes('INSERT INTO "Admin".product_textures'))
    );
  });
});
