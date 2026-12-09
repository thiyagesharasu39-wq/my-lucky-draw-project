const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const jwt = require('jsonwebtoken');

process.env.DATABASE_URL = 'postgresql://test:test@localhost:5432/vetrivel_tiles_db';
process.env.JWT_SECRET = 'test_jwt_secret_at_least_32_characters_long';
process.env.FRONTEND_ORIGIN = 'http://localhost:4200';

const db = require('../config/db');
const { app } = require('../server');
const { UPLOAD_ROOT } = require('../middleware/uploadMiddleware');

describe('Product Images API', () => {
  let server;
  let baseUrl;
  let originalQuery;
  let originalConnect;
  let mockQueryHandler;
  let token;
  const createdFiles = [];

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
    for (const filePath of createdFiles) {
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    }
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  beforeEach(() => {
    mockQueryHandler = async () => ({ rows: [] });
  });

  it('requires authentication for /api/product-images', async () => {
    const res = await fetch(`${baseUrl}/api/product-images`);
    assert.equal(res.status, 401);
  });

  it('rejects unsupported file extensions such as .txt', async () => {
    const form = new FormData();
    form.append('product_id', '1');
    form.append(
      'images',
      new Blob(['hello'], { type: 'text/plain' }),
      'notes.txt'
    );

    const res = await fetch(`${baseUrl}/api/product-images/upload`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: form,
    });
    const body = await res.json();
    assert.equal(res.status, 400);
    assert.match(body.message, /Only JPG, JPEG, PNG, and WEBP/i);
  });

  it('uploads valid PNG image and sets first image as primary', async () => {
    mockQueryHandler = async (sql, params) => {
      if (sql.includes('FROM "Admin".products WHERE id = $1')) {
        return {
          rows: [{ id: 1, product_name: 'White Marble', product_code: 'VT-1001' }],
        };
      }
      if (sql.includes('AND is_primary = TRUE')) {
        return { rows: [] };
      }
      if (sql.includes('MAX(display_order)')) {
        return { rows: [{ max_order: -1 }] };
      }
      if (sql.includes('INSERT INTO "Admin".product_images')) {
        const filename = path.basename(params[2]);
        createdFiles.push(path.join(UPLOAD_ROOT, filename));
        return {
          rows: [
            {
              id: 10,
              product_id: params[0],
              image_name: params[1],
              image_path: params[2],
              is_primary: params[3],
              display_order: params[4],
              is_active: true,
            },
          ],
        };
      }
      return { rows: [] };
    };

    const form = new FormData();
    form.append('product_id', '1');
    form.append(
      'images',
      new Blob([new Uint8Array([137, 80, 78, 71])], { type: 'image/png' }),
      'marble.png'
    );

    const res = await fetch(`${baseUrl}/api/product-images/upload`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: form,
    });
    const body = await res.json();
    assert.equal(res.status, 201);
    assert.equal(body.data.length, 1);
    assert.equal(body.data[0].is_primary, true);
    assert.match(body.data[0].image_path, /^\/uploads\/products\/tile-.*\.png$/);
  });

  it('sets primary image and reorders images', async () => {
    mockQueryHandler = async (sql, params) => {
      if (sql.includes('WHERE pi.id = $1')) {
        return {
          rows: [
            {
              id: 11,
              product_id: 1,
              product_name: 'White Marble',
              product_code: 'VT-1001',
              image_name: 'angle2.png',
              image_path: '/uploads/products/angle2.png',
              is_primary: false,
              display_order: 1,
              is_active: true,
            },
          ],
        };
      }
      if (sql.includes('SET is_primary = TRUE')) {
        return {
          rows: [
            {
              id: 11,
              product_id: 1,
              image_name: 'angle2.png',
              image_path: '/uploads/products/angle2.png',
              is_primary: true,
              display_order: 1,
              is_active: true,
            },
          ],
        };
      }
      if (sql.includes('FROM "Admin".product_images pi')) {
        return {
          rows: [
            {
              id: 11,
              product_id: 1,
              product_name: 'White Marble',
              product_code: 'VT-1001',
              image_name: 'angle2.png',
              image_path: '/uploads/products/angle2.png',
              is_primary: true,
              display_order: 0,
              is_active: true,
            },
          ],
        };
      }
      return { rows: [] };
    };

    const primaryRes = await fetch(`${baseUrl}/api/product-images/11/primary`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}` },
    });
    const primaryBody = await primaryRes.json();
    assert.equal(primaryRes.status, 200);
    assert.equal(primaryBody.data.is_primary, true);

    const reorderRes = await fetch(`${baseUrl}/api/product-images/reorder`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ product_id: 1, orderedIds: [11, 10] }),
    });
    const reorderBody = await reorderRes.json();
    assert.equal(reorderRes.status, 200);
    assert.equal(reorderBody.data.length, 1);
  });
});
