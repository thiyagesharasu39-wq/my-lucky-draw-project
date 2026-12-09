const { AuthError } = require('../services/authService');
const productImageService = require('../services/productImageService');

function parsePositiveId(rawId, label = 'image ID') {
  const parsed = Number(rawId);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new AuthError(`Invalid ${label}.`, 400);
  }
  return parsed;
}

async function getAll(req, res, next) {
  try {
    const { productId, search, status } = req.query;
    const data = await productImageService.listProductImages({
      productId,
      search,
      status,
    });
    return res.status(200).json({ success: true, data });
  } catch (err) {
    if (err instanceof AuthError) {
      return res
        .status(err.statusCode)
        .json({ success: false, message: err.message });
    }
    return next(err);
  }
}

async function upload(req, res, next) {
  try {
    const productId = req.body?.product_id;
    const files = req.files || [];
    const data = await productImageService.uploadImages(productId, files);
    return res.status(201).json({
      success: true,
      message: `${data.length} image(s) uploaded successfully.`,
      data,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return res
        .status(err.statusCode)
        .json({ success: false, message: err.message });
    }
    return next(err);
  }
}

async function update(req, res, next) {
  try {
    const id = parsePositiveId(req.params.id);
    const data = await productImageService.updateImage(id, req.body || {});
    return res.status(200).json({
      success: true,
      message: 'Product image updated successfully.',
      data,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return res
        .status(err.statusCode)
        .json({ success: false, message: err.message });
    }
    return next(err);
  }
}

async function setPrimary(req, res, next) {
  try {
    const id = parsePositiveId(req.params.id);
    const data = await productImageService.setPrimaryImage(id);
    return res.status(200).json({
      success: true,
      message: 'Primary image updated.',
      data,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return res
        .status(err.statusCode)
        .json({ success: false, message: err.message });
    }
    return next(err);
  }
}

async function reorder(req, res, next) {
  try {
    const { product_id, orderedIds } = req.body || {};
    const data = await productImageService.reorderImages(product_id, orderedIds);
    return res.status(200).json({
      success: true,
      message: 'Image order updated.',
      data,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return res
        .status(err.statusCode)
        .json({ success: false, message: err.message });
    }
    return next(err);
  }
}

async function remove(req, res, next) {
  try {
    const id = parsePositiveId(req.params.id);
    await productImageService.deleteImage(id);
    return res.status(200).json({
      success: true,
      message: 'Product image deleted successfully.',
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return res
        .status(err.statusCode)
        .json({ success: false, message: err.message });
    }
    return next(err);
  }
}

module.exports = {
  getAll,
  upload,
  update,
  setPrimary,
  reorder,
  remove,
};
