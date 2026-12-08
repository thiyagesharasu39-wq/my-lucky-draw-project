const productService = require('../services/productService');

async function getNextCode(_req, res) {
  try {
    const code = await productService.generateNextCode();
    return res.status(200).json({ success: true, data: { product_code: code } });
  } catch (err) {
    console.error('Error generating product code:', err);
    return res.status(500).json({ success: false, message: 'Failed to generate product code.' });
  }
}

async function getAll(req, res) {
  try {
    const { search, categoryId, brand, status } = req.query;
    const products = await productService.listProducts({ search, categoryId, brand, status });
    return res.status(200).json({ success: true, data: products });
  } catch (err) {
    console.error('Error listing products:', err);
    return res.status(500).json({ success: false, message: 'Failed to load products.' });
  }
}

async function getOne(req, res) {
  try {
    const product = await productService.getProductById(Number(req.params.id));
    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found.' });
    }
    return res.status(200).json({ success: true, data: product });
  } catch (err) {
    console.error('Error fetching product:', err);
    return res.status(500).json({ success: false, message: 'Failed to fetch product.' });
  }
}

async function create(req, res) {
  try {
    const { product_code, product_name, category_id, brand, tiles_type, description, image_url, status } =
      req.body || {};

    if (!product_name || !String(product_name).trim()) {
      return res.status(400).json({ success: false, message: 'Product name is required.' });
    }
    if (!category_id) {
      return res.status(400).json({ success: false, message: 'Category is required.' });
    }

    const created = await productService.createProduct({
      product_code,
      product_name,
      category_id,
      brand,
      tiles_type,
      description,
      image_url,
      status,
    });
    return res.status(201).json({ success: true, data: created });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ success: false, message: 'Product code already exists.' });
    }
    if (err.code === '23503') {
      return res.status(400).json({ success: false, message: 'Selected category does not exist.' });
    }
    console.error('Error creating product:', err);
    return res.status(500).json({ success: false, message: 'Failed to create product.' });
  }
}

async function update(req, res) {
  try {
    const { product_code, product_name, category_id, brand, tiles_type, description, image_url, status } =
      req.body || {};

    if (!product_name || !String(product_name).trim()) {
      return res.status(400).json({ success: false, message: 'Product name is required.' });
    }
    if (!category_id) {
      return res.status(400).json({ success: false, message: 'Category is required.' });
    }

    const updated = await productService.updateProduct(Number(req.params.id), {
      product_code,
      product_name,
      category_id,
      brand,
      tiles_type,
      description,
      image_url,
      status,
    });

    if (!updated) {
      return res.status(404).json({ success: false, message: 'Product not found.' });
    }
    return res.status(200).json({ success: true, data: updated });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ success: false, message: 'Product code already exists.' });
    }
    if (err.code === '23503') {
      return res.status(400).json({ success: false, message: 'Selected category does not exist.' });
    }
    console.error('Error updating product:', err);
    return res.status(500).json({ success: false, message: 'Failed to update product.' });
  }
}

async function remove(req, res) {
  try {
    const deleted = await productService.deleteProduct(Number(req.params.id));
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Product not found.' });
    }
    return res.status(200).json({ success: true, message: 'Product deleted successfully.' });
  } catch (err) {
    console.error('Error deleting product:', err);
    return res.status(500).json({ success: false, message: 'Failed to delete product.' });
  }
}

module.exports = {
  getNextCode,
  getAll,
  getOne,
  create,
  update,
  remove,
};
