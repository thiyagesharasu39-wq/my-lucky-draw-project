const productCategoryService = require('../services/productCategoryService');

async function getNextCode(_req, res) {
  try {
    const code = await productCategoryService.generateNextCode();
    return res.status(200).json({ success: true, data: { category_code: code } });
  } catch (err) {
    console.error('Error generating category code:', err);
    return res.status(500).json({ success: false, message: 'Failed to generate category code.' });
  }
}

async function getAll(req, res) {
  try {
    const { search, status, parentId } = req.query;
    const categories = await productCategoryService.listCategories({ search, status, parentId });
    return res.status(200).json({ success: true, data: categories });
  } catch (err) {
    console.error('Error listing product categories:', err);
    return res.status(500).json({ success: false, message: 'Failed to load product categories.' });
  }
}

async function getActive(_req, res) {
  try {
    const categories = await productCategoryService.listActiveCategories();
    return res.status(200).json({ success: true, data: categories });
  } catch (err) {
    console.error('Error listing active product categories:', err);
    return res.status(500).json({ success: false, message: 'Failed to load active categories.' });
  }
}

async function getOne(req, res) {
  try {
    const category = await productCategoryService.getCategoryById(Number(req.params.id));
    if (!category) {
      return res.status(404).json({ success: false, message: 'Category not found.' });
    }
    return res.status(200).json({ success: true, data: category });
  } catch (err) {
    console.error('Error fetching category:', err);
    return res.status(500).json({ success: false, message: 'Failed to fetch category.' });
  }
}

async function create(req, res) {
  try {
    const { category_code, category_name, parent_id, description, status } = req.body || {};
    if (!category_name || !String(category_name).trim()) {
      return res.status(400).json({ success: false, message: 'Category name is required.' });
    }

    const created = await productCategoryService.createCategory({
      category_code,
      category_name,
      parent_id,
      description,
      status,
    });
    return res.status(201).json({ success: true, data: created });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ success: false, message: 'Category code already exists.' });
    }
    console.error('Error creating category:', err);
    return res.status(500).json({ success: false, message: 'Failed to create category.' });
  }
}

async function update(req, res) {
  try {
    const { category_code, category_name, parent_id, description, status } = req.body || {};
    if (!category_name || !String(category_name).trim()) {
      return res.status(400).json({ success: false, message: 'Category name is required.' });
    }

    const updated = await productCategoryService.updateCategory(Number(req.params.id), {
      category_code,
      category_name,
      parent_id,
      description,
      status,
    });

    if (!updated) {
      return res.status(404).json({ success: false, message: 'Category not found.' });
    }
    return res.status(200).json({ success: true, data: updated });
  } catch (err) {
    if (err.statusCode === 400) {
      return res.status(400).json({ success: false, message: err.message });
    }
    if (err.code === '23505') {
      return res.status(409).json({ success: false, message: 'Category code already exists.' });
    }
    console.error('Error updating category:', err);
    return res.status(500).json({ success: false, message: 'Failed to update category.' });
  }
}

async function remove(req, res) {
  try {
    const deleted = await productCategoryService.deleteCategory(Number(req.params.id));
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Category not found.' });
    }
    return res.status(200).json({ success: true, message: 'Category deleted successfully.' });
  } catch (err) {
    if (err.statusCode === 409) {
      return res.status(409).json({ success: false, message: err.message });
    }
    console.error('Error deleting category:', err);
    return res.status(500).json({ success: false, message: 'Failed to delete category.' });
  }
}

module.exports = {
  getNextCode,
  getAll,
  getActive,
  getOne,
  create,
  update,
  remove,
};
