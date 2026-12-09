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
const { BRAND_UPLOAD_ROOT } = require('../middleware/brandLogoUploadMiddleware');

describe('Brand Management API', () => {
  let server;
  let baseUrl;
  let originalQuery;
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

  it('requires authentication for /api/brands', async () => {
    const res = await fetch(`${baseUrl}/api/brands`);
    assert.equal(res.status, 401);
  });

  it('rejects unsupported logo file types and duplicate brand_code', async () => {
    const badForm = new FormData();
    badForm.append('brand_code', 'BRD-001');
    badForm.append('brand_name', 'Kajaria');
    badForm.append('logo', new Blob(['bad'], { type: 'text/plain' }), 'bad.txt');

    const badRes = await fetch(`${baseUrl}/api/brands`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: badForm,
    });
    assert.equal(badRes.status, 400);

    mockQueryHandler = async (sql) => {
      if (sql.includes('UPPER(brand_code)')) {
        return { rows: [{ id: 1 }] };
      }
      return { rows: [] };
    };

    const dupForm = new FormData();
    dupForm.append('brand_code', 'BRD-001');
    dupForm.append('brand_name', 'Kajaria');

    const dupRes = await fetch(`${baseUrl}/api/brands`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: dupForm,
    });
    assert.equal(dupRes.status, 409);
  });

  it('creates a brand with PNG logo upload and lists brands', async () => {
    mockQueryHandler = async (sql, params) => {
      if (sql.includes('UPPER(brand_code)')) {
        return { rows: [] };
      }
      if (sql.includes('INSERT INTO "Admin".brands')) {
        if (params[3]) {
          createdFiles.push(path.join(BRAND_UPLOAD_ROOT, path.basename(params[3])));
        }
        return {
          rows: [
            {
              id: 1,
              brand_code: params[0],
              brand_name: params[1],
              description: params[2],
              brand_logo_path: params[3],
              is_active: params[4],
            },
          ],
        };
      }
      return {
        rows: [
          {
            id: 1,
            brand_code: 'BRD-001',
            brand_name: 'Vetrivel',
            description: 'House flagship brand',
            brand_logo_path: '/uploads/brands/vetrivel.png',
            is_active: true,
          },
        ],
      };
    };

    const form = new FormData();
    form.append('brand_code', 'BRD-001');
    form.append('brand_name', 'Vetrivel');
    form.append('description', 'House flagship brand');
    form.append('is_active', 'true');
    form.append(
      'logo',
      new Blob([new Uint8Array([137, 80, 78, 71])], { type: 'image/png' }),
      'vetrivel.png'
    );

    const createRes = await fetch(`${baseUrl}/api/brands`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: form,
    });
    const createBody = await createRes.json();
    assert.equal(createRes.status, 201);
    assert.equal(createBody.data.brand_code, 'BRD-001');
    assert.match(
      createBody.data.brand_logo_path,
      /^\/uploads\/brands\/brand-.*\.png$/
    );

    const listRes = await fetch(`${baseUrl}/api/brands`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const listBody = await listRes.json();
    assert.equal(listRes.status, 200);
    assert.equal(listBody.data.length, 1);
  });
});
