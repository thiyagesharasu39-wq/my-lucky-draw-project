const { query } = require('../config/db');

function formatShowroomProduct(row) {
  return {
    id: Number(row.id),
    product_code: row.product_code,
    product_name: row.product_name,
    category_id: Number(row.category_id),
    category_name: row.category_name ?? 'Tiles',
    brand: row.brand ?? 'Vetrivel',
    brand_logo_path: row.brand_logo_path ?? '',
    uom_name: row.uom_name ?? '',
    uom_symbol: row.uom_symbol ?? '',
    description: row.description ?? '',
    image_url: row.image_url ?? '',
    size_count: row.size_count !== undefined ? Number(row.size_count) : 0,
    created_at: row.created_at,
  };
}

/**
 * Fetches active categories with active product counts and a preview image.
 */
async function listActiveCategories() {
  const { rows } = await query(`
    SELECT
      c.id,
      c.category_code,
      c.category_name,
      c.description,
      COUNT(p.id)::int AS product_count,
      COALESCE(
        (
          SELECT pi.image_path
          FROM "Admin".products p2
          INNER JOIN "Admin".product_images pi ON pi.product_id = p2.id
          WHERE p2.category_id = c.id
            AND p2.is_active = TRUE
            AND pi.is_active = TRUE
          ORDER BY pi.is_primary DESC, pi.display_order ASC, pi.id ASC
          LIMIT 1
        ),
        ''
      ) AS preview_image
    FROM "Admin".product_categories c
    LEFT JOIN "Admin".products p
      ON p.category_id = c.id AND p.is_active = TRUE
    WHERE c.is_active = TRUE
    GROUP BY c.id
    ORDER BY c.category_name ASC
  `);

  return rows.map((r) => ({
    id: Number(r.id),
    category_code: r.category_code,
    category_name: r.category_name,
    description: r.description ?? '',
    product_count: Number(r.product_count ?? 0),
    preview_image: r.preview_image ?? '',
  }));
}

/**
 * Fetches active brands for showroom filtering.
 */
async function listActiveBrands() {
  const { rows } = await query(`
    SELECT id, brand_code, brand_name, brand_logo_path
    FROM "Admin".brands
    WHERE is_active = TRUE
    ORDER BY brand_name ASC
  `);

  return rows.map((r) => ({
    id: Number(r.id),
    brand_code: r.brand_code,
    brand_name: r.brand_name,
    brand_logo_path: r.brand_logo_path ?? '',
  }));
}

/**
 * Lists active showroom products with optional search, categoryId, and brand filters.
 */
async function listShowroomProducts({ search, categoryId, brand, sort = 'asc' } = {}) {
  const conditions = ['p.is_active = TRUE'];
  const params = [];

  if (typeof search === 'string' && search.trim()) {
    params.push(`%${search.trim()}%`);
    conditions.push(
      `(p.product_name ILIKE $${params.length} OR p.product_code ILIKE $${params.length})`
    );
  }

  if (categoryId !== undefined && categoryId !== null && String(categoryId).trim() !== '') {
    params.push(Number(categoryId));
    conditions.push(`p.category_id = $${params.length}`);
  }

  if (typeof brand === 'string' && brand.trim()) {
    params.push(brand.trim());
    conditions.push(`COALESCE(b.brand_name, p.brand) ILIKE $${params.length}`);
  }

  const orderClause =
    sort === 'latest' ? 'ORDER BY p.created_at DESC, p.id DESC' : 'ORDER BY p.id ASC';

  const { rows } = await query(
    `
    SELECT
      p.id,
      p.product_code,
      p.product_name,
      p.category_id,
      c.category_name,
      COALESCE(b.brand_name, p.brand) AS brand,
      COALESCE(b.brand_logo_path, '') AS brand_logo_path,
      COALESCE(u.unit_name, '') AS uom_name,
      COALESCE(u.unit_symbol, '') AS uom_symbol,
      p.description,
      COALESCE(
        (
          SELECT pi.image_path
          FROM "Admin".product_images pi
          WHERE pi.product_id = p.id AND pi.is_active = TRUE
          ORDER BY pi.is_primary DESC, pi.display_order ASC, pi.id ASC
          LIMIT 1
        ),
        ''
      ) AS image_url,
      (
        SELECT COUNT(*)::int
        FROM "Admin".product_sizes ps
        INNER JOIN "Admin".tile_sizes ts ON ts.id = ps.size_id
        WHERE ps.product_id = p.id AND ts.is_active = TRUE
      ) AS size_count,
      p.created_at
    FROM "Admin".products p
    LEFT JOIN "Admin".product_categories c ON p.category_id = c.id
    LEFT JOIN "Admin".brands b ON p.brand_id = b.id
    LEFT JOIN "Admin".units_of_measurement u ON p.uom_id = u.id
    WHERE ${conditions.join(' AND ')}
    ${orderClause}
    `,
    params
  );

  return rows.map(formatShowroomProduct);
}

/**
 * Fetches complete showroom home payload (categories, brands, featured, latest, all active products).
 */
async function getShowroomHome() {
  const [categories, brands, allProducts, latestProducts] = await Promise.all([
    listActiveCategories(),
    listActiveBrands(),
    listShowroomProducts({ sort: 'asc' }),
    listShowroomProducts({ sort: 'latest' }),
  ]);

  const featuredProducts = allProducts
    .filter((p) => Boolean(p.image_url))
    .slice(0, 6);

  return {
    categories,
    brands,
    featured_products:
      featuredProducts.length > 0 ? featuredProducts : allProducts.slice(0, 6),
    latest_products: latestProducts.slice(0, 6),
    products: allProducts,
  };
}

/**
 * Fetches full active product details including gallery images, specifications, sizes, and textures.
 */
async function getShowroomProductById(id) {
  const { rows } = await query(
    `
    SELECT
      p.id,
      p.product_code,
      p.product_name,
      p.category_id,
      c.category_name,
      COALESCE(b.brand_name, p.brand) AS brand,
      COALESCE(b.brand_logo_path, '') AS brand_logo_path,
      COALESCE(u.unit_name, '') AS uom_name,
      COALESCE(u.unit_symbol, '') AS uom_symbol,
      p.description,
      COALESCE(
        (
          SELECT pi.image_path
          FROM "Admin".product_images pi
          WHERE pi.product_id = p.id AND pi.is_active = TRUE
          ORDER BY pi.is_primary DESC, pi.display_order ASC, pi.id ASC
          LIMIT 1
        ),
        ''
      ) AS image_url,
      p.created_at
    FROM "Admin".products p
    LEFT JOIN "Admin".product_categories c ON p.category_id = c.id
    LEFT JOIN "Admin".brands b ON p.brand_id = b.id
    LEFT JOIN "Admin".units_of_measurement u ON p.uom_id = u.id
    WHERE p.id = $1 AND p.is_active = TRUE
    LIMIT 1
    `,
    [id]
  );

  if (rows.length === 0) {
    return null;
  }

  const [imagesRes, specsRes, sizesRes, texturesRes] = await Promise.all([
    query(
      `SELECT id, image_name, image_path, is_primary, display_order
       FROM "Admin".product_images
       WHERE product_id = $1 AND is_active = TRUE
       ORDER BY is_primary DESC, display_order ASC, id ASC`,
      [id]
    ),
    query(
      `SELECT
         a.attribute_name,
         a.attribute_type,
         av.value_label
       FROM "Admin".product_attribute_values pav
       INNER JOIN "Admin".attributes a ON a.id = pav.attribute_id
       INNER JOIN "Admin".attribute_values av ON av.id = pav.attribute_value_id
       WHERE pav.product_id = $1 AND a.is_active = TRUE AND av.is_active = TRUE
       ORDER BY a.id ASC`,
      [id]
    ),
    query(
      `SELECT ts.id, ts.size_code, ts.size_name, ts.length, ts.width, ts.measurement_unit
       FROM "Admin".product_sizes ps
       INNER JOIN "Admin".tile_sizes ts ON ts.id = ps.size_id
       WHERE ps.product_id = $1 AND ts.is_active = TRUE
       ORDER BY ts.id ASC`,
      [id]
    ),
    query(
      `SELECT ta.id, ta.texture_code, ta.texture_name, ta.texture_path, ta.texture_type, ta.description
       FROM "Admin".product_textures pt
       INNER JOIN "Admin".texture_assets ta ON ta.id = pt.texture_id
       WHERE pt.product_id = $1 AND ta.is_active = TRUE
       ORDER BY ta.id ASC`,
      [id]
    ),
  ]);

  return {
    ...formatShowroomProduct(rows[0]),
    size_count: sizesRes.rows.length,
    images: imagesRes.rows.map((r) => ({
      id: Number(r.id),
      image_name: r.image_name ?? '',
      image_path: r.image_path,
      is_primary: Boolean(r.is_primary),
      display_order: Number(r.display_order ?? 0),
    })),
    specifications: specsRes.rows.map((r) => ({
      attribute_name: r.attribute_name,
      attribute_type: r.attribute_type,
      value_label: r.value_label,
    })),
    sizes: sizesRes.rows.map((r) => ({
      id: Number(r.id),
      size_code: r.size_code,
      size_name: r.size_name,
      length: Number(r.length),
      width: Number(r.width),
      measurement_unit: r.measurement_unit,
    })),
    textures: texturesRes.rows.map((r) => ({
      id: Number(r.id),
      texture_code: r.texture_code,
      texture_name: r.texture_name,
      texture_path: r.texture_path,
      texture_type: r.texture_type,
      description: r.description ?? '',
    })),
  };
}

module.exports = {
  getShowroomHome,
  listShowroomProducts,
  getShowroomProductById,
};
