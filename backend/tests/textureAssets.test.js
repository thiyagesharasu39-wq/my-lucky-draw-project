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
const { TEXTURE_UPLOAD_ROOT } = require('../middleware/textureUploadMiddleware');

describe('Texture Assets API', () => {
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

  it('requires authentication for /api/texture-assets', async () => {
    const res = await fetch(`${baseUrl}/api/texture-assets`);
    assert.equal(res.status, 401);
  });

  it('rejects unsupported texture file types and missing file', async () => {
    const badForm = new FormData();
    badForm.append('texture_code', 'TEX-001');
    badForm.append('texture_name', 'Marble Albedo');
    badForm.append(
      'texture',
      new Blob(['text'], { type: 'text/plain' }),
      'bad.txt'
    );

    const badRes = await fetch(`${baseUrl}/api/texture-assets`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: badForm,
    });
    assert.equal(badRes.status, 400);

    const noFileForm = new FormData();
    noFileForm.append('texture_code', 'TEX-001');
    noFileForm.append('texture_name', 'Marble Albedo');

    const noFileRes = await fetch(`${baseUrl}/api/texture-assets`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: noFileForm,
    });
    assert.equal(noFileRes.status, 400);
  });

  it('creates a texture asset with PNG upload and lists textures', async () => {
    mockQueryHandler = async (sql, params) => {
      if (sql.includes('UPPER(texture_code)')) {
        return { rows: [] };
      }
      if (sql.includes('INSERT INTO "Admin".texture_assets')) {
        createdFiles.push(path.join(TEXTURE_UPLOAD_ROOT, path.basename(params[2])));
        return {
          rows: [
            {
              id: 1,
              texture_code: params[0],
              texture_name: params[1],
              texture_path: params[2],
              texture_type: params[3],
              description: params[4],
              is_active: params[5],
            },
          ],
        };
      }
      return {
        rows: [
          {
            id: 1,
            texture_code: 'TEX-001',
            texture_name: 'Carrara White Albedo',
            texture_path: '/uploads/textures/sample.png',
            texture_type: 'Albedo',
            description: 'Seamless marble diffuse map',
            is_active: true,
          },
        ],
      };
    };

    const form = new FormData();
    form.append('texture_code', 'TEX-001');
    form.append('texture_name', 'Carrara White Albedo');
    form.append('texture_type', 'Albedo');
    form.append('description', 'Seamless marble diffuse map');
    form.append('is_active', 'true');
    form.append(
      'texture',
      new Blob([new Uint8Array([137, 80, 78, 71])], { type: 'image/png' }),
      'carrara.png'
    );

    const createRes = await fetch(`${baseUrl}/api/texture-assets`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: form,
    });
    const createBody = await createRes.json();
    assert.equal(createRes.status, 201);
    assert.equal(createBody.data.texture_code, 'TEX-001');
    assert.match(
      createBody.data.texture_path,
      /^\/uploads\/textures\/tex-.*\.png$/
    );

    const listRes = await fetch(`${baseUrl}/api/texture-assets`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const listBody = await listRes.json();
    assert.equal(listRes.status, 200);
    assert.equal(listBody.data.length, 1);
  });
});
