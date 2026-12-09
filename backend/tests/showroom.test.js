const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');

process.env.DATABASE_URL = 'postgresql://test:test@localhost:5432/vetrivel_tiles_db';
process.env.JWT_SECRET = 'test_jwt_secret_at_least_32_characters_long';
process.env.FRONTEND_ORIGIN = 'http://localhost:4200';

const db = require('../config/db');
const { app } = require('../server');

describe('Digital Showroom Public API', () => {
  let server;
  let baseUrl;
  let originalQuery;
  let mockQueryHandler;

  before(async () => {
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

  it('serves GET /api/showroom/home publicly without authentication', async () => {
    mockQueryHandler = async (sql) => {
      if (sql.includes('FROM "Admin".product_categories c')) {
        return {
          rows: [
            {
              id: 1,
              category_code: 'CAT001',
              category_name: 'Floor Tiles',
              description: 'Porcelain and vitrified floor tiles',
              product_count: 1,
              preview_image: '/uploads/products/tile1.png',
            },
          ],
        };
      }
      if (sql.includes('FROM "Admin".brands')) {
        return {
          rows: [
            { id: 1, brand_code: 'BRD-001', brand_name: 'Vetrivel', brand_logo_path: '' },
          ],
        };
      }
      if (sql.includes('FROM "Admin".products p')) {
        return {
          rows: [
            {
              id: 1,
              product_code: 'VT-1001',
              product_name: 'White Marble Glossy',
              category_id: 1,
              category_name: 'Floor Tiles',
              brand: 'Vetrivel',
              brand_logo_path: '',
              uom_name: 'Box',
              uom_symbol: 'box',
              description: 'Glossy floor slab',
              image_url: '/uploads/products/tile1.png',
              size_count: 2,
              created_at: new Date().toISOString(),
            },
          ],
        };
      }
      return { rows: [] };
    };

    const res = await fetch(`${baseUrl}/api/showroom/home`);
    const body = await res.json();
    assert.equal(res.status, 200);
    assert.equal(body.success, true);
    assert.equal(body.data.categories.length, 1);
    assert.equal(body.data.brands.length, 1);
    assert.equal(body.data.featured_products.length, 1);
    assert.equal(body.data.products.length, 1);
  });

  it('returns active product details with specifications, sizes, images, and textures', async () => {
    mockQueryHandler = async (sql) => {
      if (sql.includes('WHERE p.id = $1 AND p.is_active = TRUE')) {
        return {
          rows: [
            {
              id: 1,
              product_code: 'VT-1001',
              product_name: 'White Marble Glossy',
              category_id: 1,
              category_name: 'Floor Tiles',
              brand: 'Vetrivel',
              brand_logo_path: '',
              uom_name: 'Box',
              uom_symbol: 'box',
              description: 'Glossy floor slab',
              image_url: '/uploads/products/tile1.png',
              created_at: new Date().toISOString(),
            },
          ],
        };
      }
      if (sql.includes('FROM "Admin".product_images')) {
        return {
          rows: [
            {
              id: 10,
              image_name: 'front.png',
              image_path: '/uploads/products/tile1.png',
              is_primary: true,
              display_order: 0,
            },
          ],
        };
      }
      if (sql.includes('FROM "Admin".product_attribute_values')) {
        return {
          rows: [
            { attribute_name: 'Material', attribute_type: 'Material', value_label: 'Porcelain' },
          ],
        };
      }
      if (sql.includes('FROM "Admin".product_sizes')) {
        return {
          rows: [
            {
              id: 5,
              size_code: 'SIZE-001',
              size_name: '600 x 600 mm',
              length: 600,
              width: 600,
              measurement_unit: 'MM',
            },
          ],
        };
      }
      if (sql.includes('FROM "Admin".product_textures')) {
        return {
          rows: [
            {
              id: 3,
              texture_code: 'TEX-001',
              texture_name: 'Marble Albedo',
              texture_path: '/uploads/textures/marble.png',
              texture_type: 'Albedo',
              description: 'Seamless map',
            },
          ],
        };
      }
      return { rows: [] };
    };

    const res = await fetch(`${baseUrl}/api/showroom/products/1`);
    const body = await res.json();
    assert.equal(res.status, 200);
    assert.equal(body.data.specifications[0].value_label, 'Porcelain');
    assert.equal(body.data.sizes[0].size_name, '600 x 600 mm');
    assert.equal(body.data.textures[0].texture_type, 'Albedo');
    assert.equal('purchase_price' in body.data, false);
    assert.equal('selling_price' in body.data, false);
  });
});
